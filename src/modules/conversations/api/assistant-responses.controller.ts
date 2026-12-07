import {
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Res,
  Sse,
  UseGuards,
} from '@nestjs/common';
import type { MessageEvent as NestMessageEvent } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiExtension,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiProduces,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { Observable } from 'rxjs';

import { AuthenticatedUser } from '../../identity/api/authenticated-user';
import { OwnerAuthenticationGuard } from '../../identity/api/owner-authentication.guard';
import type { AuthenticatedUserContext } from '../../identity/application/authenticated-user-context';
import { CancelAssistantResponseUseCase } from '../application/cancel-assistant-response.use-case';
import {
  AssistantResponseAlreadyActiveError,
  AssistantResponseIdempotencyConflictError,
  AssistantResponseNotFoundError,
  AssistantResponseNotCompletedError,
  AssistantResponseSourceMessageNotFoundError,
  AssistantResponseStreamActiveError,
  ConversationNotFoundError,
} from '../application/conversation.errors';
import { CreateAssistantResponseUseCase } from '../application/create-assistant-response.use-case';
import { GetAssistantResponseUseCase } from '../application/get-assistant-response.use-case';
import { SaveAssistantResponseUseCase } from '../application/save-assistant-response.use-case';
import { UnsaveAssistantResponseUseCase } from '../application/unsave-assistant-response.use-case';
import {
  StreamAssistantResponseUseCase,
  type AssistantResponseEvent,
} from '../application/stream-assistant-response.use-case';
import type { AssistantResponse } from '../domain/assistant-response';
import {
  AssistantResponseDto,
  CreateAssistantResponseRequestDto,
  SavedResponseStateDto,
} from './conversation.dtos';

@ApiTags('assistant responses')
@ApiBearerAuth()
@UseGuards(OwnerAuthenticationGuard)
@ApiUnauthorizedResponse({ description: 'Authentication context is missing or invalid.' })
@ApiBadRequestResponse({ description: 'Request validation failed.' })
@Controller('conversations/:conversationId/responses')
export class AssistantResponsesController {
  constructor(
    private readonly createResponse: CreateAssistantResponseUseCase,
    private readonly getResponse: GetAssistantResponseUseCase,
    private readonly cancelResponse: CancelAssistantResponseUseCase,
    private readonly streamResponse: StreamAssistantResponseUseCase,
    private readonly saveResponse: SaveAssistantResponseUseCase,
    private readonly unsaveResponse: UnsaveAssistantResponseUseCase,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Create an idempotent durable assistant response' })
  @ApiParam({ name: 'conversationId', format: 'uuid' })
  @ApiCreatedResponse({ type: AssistantResponseDto, description: 'Response created.' })
  @ApiResponse({ status: 200, type: AssistantResponseDto, description: 'Equivalent retry.' })
  @ApiNotFoundResponse({
    description: 'Conversation or source message is absent, foreign, or does not belong to it.',
  })
  @ApiConflictResponse({ description: 'The request is not valid for the current state.' })
  async create(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Param('conversationId', new ParseUUIDPipe({ version: '4' })) conversationId: string,
    @Body() request: CreateAssistantResponseRequestDto,
    @Res({ passthrough: true }) httpResponse: Response,
  ): Promise<AssistantResponseDto> {
    try {
      const result = await this.createResponse.execute({
        ownerId: user.ownerId,
        conversationId,
        clientResponseId: request.clientResponseId,
        sourceMessageId: request.sourceMessageId,
      });
      httpResponse.status(result.created ? HttpStatus.CREATED : HttpStatus.OK);
      return this.mapResponse(result.response);
    } catch (error: unknown) {
      this.rethrowPublicError(error);
    }
  }

  @Put(':responseId/saved')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Save a completed assistant response idempotently' })
  @ApiParam({ name: 'conversationId', format: 'uuid' })
  @ApiParam({ name: 'responseId', format: 'uuid' })
  @ApiOkResponse({ type: SavedResponseStateDto })
  @ApiNotFoundResponse({
    description: 'Response is absent, foreign, or belongs to another conversation.',
  })
  @ApiConflictResponse({ description: 'Response is not completed with textual content.' })
  async save(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Param('conversationId', new ParseUUIDPipe({ version: '4' })) conversationId: string,
    @Param('responseId', new ParseUUIDPipe({ version: '4' })) responseId: string,
  ): Promise<SavedResponseStateDto> {
    try {
      const result = await this.saveResponse.execute(user.ownerId, conversationId, responseId);
      return { ...result, savedAt: result.savedAt?.toISOString() ?? null };
    } catch (error: unknown) {
      this.rethrowPublicError(error);
    }
  }

  @Delete(':responseId/saved')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove a saved assistant response idempotently' })
  @ApiParam({ name: 'conversationId', format: 'uuid' })
  @ApiParam({ name: 'responseId', format: 'uuid' })
  @ApiOkResponse({ type: SavedResponseStateDto })
  @ApiNotFoundResponse({
    description: 'Response is absent, foreign, or belongs to another conversation.',
  })
  async unsave(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Param('conversationId', new ParseUUIDPipe({ version: '4' })) conversationId: string,
    @Param('responseId', new ParseUUIDPipe({ version: '4' })) responseId: string,
  ): Promise<SavedResponseStateDto> {
    try {
      const result = await this.unsaveResponse.execute(user.ownerId, conversationId, responseId);
      return { ...result, savedAt: null };
    } catch (error: unknown) {
      this.rethrowPublicError(error);
    }
  }

  @Get(':responseId')
  @ApiOperation({ summary: 'Get durable assistant response state' })
  @ApiParam({ name: 'conversationId', format: 'uuid' })
  @ApiParam({ name: 'responseId', format: 'uuid' })
  @ApiOkResponse({ type: AssistantResponseDto })
  @ApiNotFoundResponse({ description: 'Response is absent or belongs to another owner.' })
  async get(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Param('conversationId', new ParseUUIDPipe({ version: '4' })) conversationId: string,
    @Param('responseId', new ParseUUIDPipe({ version: '4' })) responseId: string,
  ): Promise<AssistantResponseDto> {
    try {
      const response = await this.getResponse.execute(responseId, user.ownerId);
      this.assertConversation(response, conversationId);
      return this.mapResponse(response);
    } catch (error: unknown) {
      this.rethrowPublicError(error);
    }
  }

  @Post(':responseId/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel an assistant response idempotently' })
  @ApiParam({ name: 'conversationId', format: 'uuid' })
  @ApiParam({ name: 'responseId', format: 'uuid' })
  @ApiOkResponse({ type: AssistantResponseDto })
  @ApiNotFoundResponse({ description: 'Response is absent or belongs to another owner.' })
  async cancel(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Param('conversationId', new ParseUUIDPipe({ version: '4' })) conversationId: string,
    @Param('responseId', new ParseUUIDPipe({ version: '4' })) responseId: string,
  ): Promise<AssistantResponseDto> {
    try {
      const current = await this.getResponse.execute(responseId, user.ownerId);
      this.assertConversation(current, conversationId);
      return this.mapResponse({
        ...(await this.cancelResponse.execute(responseId, user.ownerId)),
        saved: current.saved ?? false,
      });
    } catch (error: unknown) {
      this.rethrowPublicError(error);
    }
  }

  @Sse(':responseId/events')
  @ApiOperation({
    summary: 'Stream provider-neutral assistant response events without delta replay',
  })
  @ApiParam({ name: 'conversationId', format: 'uuid' })
  @ApiParam({ name: 'responseId', format: 'uuid' })
  @ApiProduces('text/event-stream')
  @ApiExtension('x-sse-events', {
    'response.started': eventSchema('response.started'),
    'response.delta': eventSchema('response.delta', { delta: { type: 'string' } }),
    'response.completed': eventSchema('response.completed', { content: { type: 'string' } }),
    'response.failed': eventSchema('response.failed', {
      failureCode: { type: 'string', enum: ['generation_failed'] },
    }),
    'response.cancelled': eventSchema('response.cancelled'),
  })
  @ApiOkResponse({
    description: 'SSE response lifecycle events.',
    content: {
      'text/event-stream': {
        schema: {
          type: 'string',
          example:
            'event: response.delta\\nid: response-id:2\\ndata: {"type":"response.delta","responseId":"00000000-0000-4000-8000-000000000001","sequence":2,"occurredAt":"2026-07-18T00:00:00.000Z","delta":"fragment"}\\n\\n',
        },
      },
    },
  })
  @ApiNotFoundResponse({ description: 'Response is absent or belongs to another owner.' })
  @ApiConflictResponse({ description: 'The response already has an active stream.' })
  async events(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Param('conversationId', new ParseUUIDPipe({ version: '4' })) conversationId: string,
    @Param('responseId', new ParseUUIDPipe({ version: '4' })) responseId: string,
  ): Promise<Observable<NestMessageEvent>> {
    try {
      const current = await this.getResponse.execute(responseId, user.ownerId);
      this.assertConversation(current, conversationId);
      const session = await this.streamResponse.prepare(responseId, user.ownerId);
      return new Observable<NestMessageEvent>((subscriber) => {
        const abortController = new AbortController();
        const iterator = this.streamResponse
          .stream(session, abortController.signal)
          [Symbol.asyncIterator]();
        const pump = async (): Promise<void> => {
          try {
            while (!subscriber.closed) {
              const result = await iterator.next();
              if (result.done) {
                subscriber.complete();
                return;
              }
              subscriber.next(this.mapEvent(result.value));
            }
          } catch (error: unknown) {
            subscriber.error(error);
          }
        };
        void pump();
        return () => {
          abortController.abort();
          void iterator.return?.();
        };
      });
    } catch (error: unknown) {
      this.rethrowPublicError(error);
    }
  }

  private mapResponse(response: AssistantResponse & { saved?: boolean }): AssistantResponseDto {
    return {
      id: response.id,
      conversationId: response.conversationId,
      clientResponseId: response.clientResponseId,
      sourceMessageId: response.sourceMessageId,
      status: response.status,
      content: response.status === 'completed' ? response.content : null,
      sequence: response.sequence,
      failureCode: response.failureCode,
      createdAt: response.createdAt.toISOString(),
      startedAt: response.startedAt?.toISOString() ?? null,
      finishedAt: response.finishedAt?.toISOString() ?? null,
      saved: response.saved ?? false,
    };
  }

  private mapEvent(event: AssistantResponseEvent): NestMessageEvent {
    return {
      id: `${event.responseId}:${String(event.sequence)}`,
      type: event.type,
      data: event,
    };
  }

  private assertConversation(response: AssistantResponse, conversationId: string): void {
    if (response.conversationId !== conversationId) {
      throw new AssistantResponseNotFoundError();
    }
  }

  private rethrowPublicError(error: unknown): never {
    if (error instanceof ConversationNotFoundError) {
      throw new NotFoundException({
        code: 'conversation_not_found',
        message: 'Conversation not found',
      });
    }
    if (error instanceof AssistantResponseNotFoundError) {
      throw new NotFoundException({ code: 'response_not_found', message: 'Response not found' });
    }
    if (error instanceof AssistantResponseNotCompletedError) {
      throw new ConflictException({
        code: 'response_not_completed',
        message: 'Response is not completed',
      });
    }
    if (error instanceof AssistantResponseSourceMessageNotFoundError) {
      throw new NotFoundException({
        code: 'response_source_message_not_found',
        message: 'Response source message not found',
      });
    }
    if (error instanceof AssistantResponseIdempotencyConflictError) {
      throw new ConflictException({
        code: 'idempotency_conflict',
        message: 'Client response identifier conflicts with an existing response',
      });
    }
    if (error instanceof AssistantResponseAlreadyActiveError) {
      throw new ConflictException({
        code: 'response_already_active',
        message: 'Conversation already has an active response',
      });
    }
    if (error instanceof AssistantResponseStreamActiveError) {
      throw new ConflictException({
        code: 'response_stream_active',
        message: 'Response already has an active stream',
      });
    }
    throw error;
  }
}

function eventSchema(
  type: AssistantResponseEvent['type'],
  additionalProperties: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    type: 'object',
    required: [
      'type',
      'responseId',
      'sequence',
      'occurredAt',
      ...Object.keys(additionalProperties),
    ],
    properties: {
      type: { type: 'string', const: type },
      responseId: { type: 'string', format: 'uuid' },
      sequence: { type: 'integer', minimum: 1 },
      occurredAt: { type: 'string', format: 'date-time' },
      ...additionalProperties,
    },
  };
}
