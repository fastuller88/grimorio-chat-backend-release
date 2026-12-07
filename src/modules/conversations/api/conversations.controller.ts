import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiExtraModels,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  getSchemaPath,
} from '@nestjs/swagger';
import type { Response } from 'express';

import type { AuthenticatedUserContext } from '../../identity/application/authenticated-user-context';
import { AuthenticatedUser } from '../../identity/api/authenticated-user';
import { OwnerAuthenticationGuard } from '../../identity/api/owner-authentication.guard';
import { AppendUserMessageUseCase } from '../application/append-user-message.use-case';
import {
  AssistantResponseNotFoundError,
  ConversationNotFoundError,
  IdempotencyConflictError,
} from '../application/conversation.errors';
import { CreateConversationUseCase } from '../application/create-conversation.use-case';
import { GetConversationUseCase } from '../application/get-conversation.use-case';
import { ListMessagesUseCase } from '../application/list-messages.use-case';
import { ListConversationsUseCase } from '../application/list-conversations.use-case';
import { ListConversationTimelineUseCase } from '../application/list-conversation-timeline.use-case';
import {
  GetTimelineContextUseCase,
  InvalidTimelineContextCursorError,
} from '../application/get-timeline-context.use-case';
import { ImageAttachmentNotFoundError } from '../application/image-attachment.errors';
import type { Conversation } from '../domain/conversation';
import type { UserMessage } from '../domain/user-message';
import {
  AppendUserMessageRequestDto,
  ConversationResponseDto,
  CreateConversationRequestDto,
  ListMessagesQueryDto,
  ListConversationsQueryDto,
  ConversationPageResponseDto,
  TimelinePageResponseDto,
  TimelineContextQueryDto,
  TimelineContextResponseDto,
  MessagePageResponseDto,
  UserMessageResponseDto,
} from './conversation.dtos';
import { MessageCursorCodec } from './message-cursor.codec';
import { ConversationCursorCodec } from './conversation-cursor.codec';
import { TimelineCursorCodec } from './timeline-cursor.codec';
import { TimelineContextCursorCodec } from './timeline-context-cursor.codec';

@ApiTags('conversations')
@ApiBearerAuth()
@ApiExtraModels(AppendUserMessageRequestDto)
@UseGuards(OwnerAuthenticationGuard)
@ApiUnauthorizedResponse({ description: 'Authentication context is missing or invalid.' })
@ApiBadRequestResponse({ description: 'Request validation failed.' })
@Controller('conversations')
export class ConversationsController {
  constructor(
    private readonly createConversation: CreateConversationUseCase,
    private readonly getConversation: GetConversationUseCase,
    private readonly appendUserMessage: AppendUserMessageUseCase,
    private readonly listMessages: ListMessagesUseCase,
    private readonly listConversations: ListConversationsUseCase,
    private readonly cursorCodec: MessageCursorCodec,
    private readonly conversationCursorCodec: ConversationCursorCodec,
    private readonly listTimeline: ListConversationTimelineUseCase,
    private readonly timelineCursorCodec: TimelineCursorCodec,
    private readonly getTimelineContext: GetTimelineContextUseCase,
    private readonly timelineContextCursorCodec: TimelineContextCursorCodec,
  ) {}

  @Get(':conversationId/timeline/context')
  @ApiOperation({
    summary: 'Resolve an owned timeline window around an assistant response',
    description:
      'Returns chronological canonical items around the anchor. Follow olderCursor or newerCursor with the cursor query parameter to continue in that direction without overlap.',
  })
  @ApiParam({ name: 'conversationId', format: 'uuid' })
  @ApiOkResponse({ type: TimelineContextResponseDto })
  @ApiNotFoundResponse({
    description:
      'The conversation or response is absent, belongs to another owner, or the response belongs to another conversation.',
  })
  async timelineContext(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Param('conversationId', new ParseUUIDPipe({ version: '4' })) conversationId: string,
    @Query() query: TimelineContextQueryDto,
  ): Promise<TimelineContextResponseDto> {
    try {
      const page = await this.getTimelineContext.execute(
        conversationId,
        query.responseId,
        user.ownerId,
        query.limit,
        this.timelineContextCursorCodec.decode(query.cursor),
      );
      return {
        items: page.items.map((item) => ({ ...item, createdAt: item.createdAt.toISOString() })),
        anchorId: query.responseId,
        olderCursor:
          page.olderPosition === null
            ? null
            : this.timelineContextCursorCodec.encode({
                anchorId: query.responseId,
                direction: 'older',
                position: page.olderPosition,
              }),
        newerCursor:
          page.newerPosition === null
            ? null
            : this.timelineContextCursorCodec.encode({
                anchorId: query.responseId,
                direction: 'newer',
                position: page.newerPosition,
              }),
      };
    } catch (error: unknown) {
      if (error instanceof InvalidTimelineContextCursorError) {
        throw new BadRequestException({ code: 'invalid_cursor', message: 'Invalid cursor' });
      }
      if (error instanceof BadRequestException) throw error;
      this.rethrowPublicError(error);
    }
  }

  @Post()
  @ApiOperation({ summary: 'Create an owned conversation' })
  @ApiCreatedResponse({ type: ConversationResponseDto })
  async create(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Body() request: CreateConversationRequestDto,
  ): Promise<ConversationResponseDto> {
    void request;
    return this.mapConversation(await this.createConversation.execute(user.ownerId));
  }

  @Get()
  @ApiOperation({ summary: 'List owned conversations without content' })
  @ApiOkResponse({ type: ConversationPageResponseDto })
  async list(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Query() query: ListConversationsQueryDto,
  ): Promise<ConversationPageResponseDto> {
    const page = await this.listConversations.execute(
      user.ownerId,
      this.conversationCursorCodec.decode(query.after),
      query.limit,
    );
    return {
      items: page.items.map((conversation) => this.mapConversation(conversation)),
      nextCursor:
        page.nextPosition === null ? null : this.conversationCursorCodec.encode(page.nextPosition),
    };
  }

  @Get(':conversationId/timeline')
  @ApiOperation({
    summary: 'List an owned canonical conversation timeline page, newest first',
    description:
      'Without after, returns the most recent items. nextCursor identifies the oldest returned item; supplying it returns the immediately older page.',
  })
  @ApiParam({ name: 'conversationId', format: 'uuid' })
  @ApiOkResponse({ type: TimelinePageResponseDto })
  @ApiNotFoundResponse({ description: 'Conversation is absent or belongs to another owner.' })
  async timeline(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Param('conversationId', new ParseUUIDPipe({ version: '4' })) conversationId: string,
    @Query() query: ListConversationsQueryDto,
  ): Promise<TimelinePageResponseDto> {
    try {
      const page = await this.listTimeline.execute(
        conversationId,
        user.ownerId,
        this.timelineCursorCodec.decode(query.after),
        query.limit,
      );
      return {
        items: page.items.map((item) => ({ ...item, createdAt: item.createdAt.toISOString() })),
        nextCursor:
          page.nextPosition === null ? null : this.timelineCursorCodec.encode(page.nextPosition),
      };
    } catch (error: unknown) {
      if (error instanceof BadRequestException) throw error;
      this.rethrowPublicError(error);
    }
  }

  @Get(':conversationId')
  @ApiOperation({ summary: 'Get an owned conversation' })
  @ApiParam({ name: 'conversationId', format: 'uuid' })
  @ApiOkResponse({ type: ConversationResponseDto })
  @ApiNotFoundResponse({ description: 'Conversation is absent or belongs to another owner.' })
  async get(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Param('conversationId', new ParseUUIDPipe({ version: '4' })) conversationId: string,
  ): Promise<ConversationResponseDto> {
    try {
      return this.mapConversation(await this.getConversation.execute(conversationId, user.ownerId));
    } catch (error: unknown) {
      this.rethrowPublicError(error);
    }
  }

  @Post(':conversationId/messages')
  @ApiOperation({ summary: 'Append an idempotent user message' })
  @ApiParam({ name: 'conversationId', format: 'uuid' })
  @ApiBody({
    schema: {
      allOf: [
        { $ref: getSchemaPath(AppendUserMessageRequestDto) },
        { anyOf: [{ required: ['content'] }, { required: ['imageAttachmentId'] }] },
      ],
    },
  })
  @ApiCreatedResponse({ type: UserMessageResponseDto, description: 'Message created.' })
  @ApiResponse({ status: 200, type: UserMessageResponseDto, description: 'Equivalent retry.' })
  @ApiNotFoundResponse({ description: 'Conversation is absent or belongs to another owner.' })
  @ApiConflictResponse({ description: 'Client message identifier has different semantics.' })
  async appendMessage(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Param('conversationId', new ParseUUIDPipe({ version: '4' })) conversationId: string,
    @Body() request: AppendUserMessageRequestDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<UserMessageResponseDto> {
    try {
      const result = await this.appendUserMessage.execute({
        ownerId: user.ownerId,
        conversationId,
        clientMessageId: request.clientMessageId,
        ...(request.content === undefined ? {} : { content: request.content }),
        ...(request.imageAttachmentId === undefined
          ? {}
          : { imageAttachmentId: request.imageAttachmentId }),
      });
      response.status(result.created ? HttpStatus.CREATED : HttpStatus.OK);
      return this.mapMessage(result.message);
    } catch (error: unknown) {
      this.rethrowPublicError(error);
    }
  }

  @Get(':conversationId/messages')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List an owned conversation message page' })
  @ApiParam({ name: 'conversationId', format: 'uuid' })
  @ApiOkResponse({ type: MessagePageResponseDto })
  @ApiNotFoundResponse({ description: 'Conversation is absent or belongs to another owner.' })
  async listConversationMessages(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Param('conversationId', new ParseUUIDPipe({ version: '4' })) conversationId: string,
    @Query() query: ListMessagesQueryDto,
  ): Promise<MessagePageResponseDto> {
    try {
      const page = await this.listMessages.execute({
        ownerId: user.ownerId,
        conversationId,
        after: this.cursorCodec.decode(query.after),
        limit: query.limit,
      });
      return {
        items: page.items.map((message) => this.mapMessage(message)),
        nextCursor: page.nextPosition === null ? null : this.cursorCodec.encode(page.nextPosition),
      };
    } catch (error: unknown) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      this.rethrowPublicError(error);
    }
  }

  private mapConversation(conversation: Conversation): ConversationResponseDto {
    return {
      id: conversation.id,
      createdAt: conversation.createdAt.toISOString(),
      updatedAt: (conversation.updatedAt ?? conversation.createdAt).toISOString(),
    };
  }

  private mapMessage(message: UserMessage): UserMessageResponseDto {
    return {
      id: message.id,
      conversationId: message.conversationId,
      clientMessageId: message.clientMessageId,
      role: message.role,
      content: message.content.length === 0 ? null : message.content,
      imageAttachment: message.imageAttachment ?? null,
      createdAt: message.createdAt.toISOString(),
    };
  }

  private rethrowPublicError(error: unknown): never {
    if (error instanceof ConversationNotFoundError) {
      throw new NotFoundException({
        code: 'conversation_not_found',
        message: 'Conversation not found',
      });
    }
    if (error instanceof AssistantResponseNotFoundError) {
      throw new NotFoundException({
        code: 'assistant_response_not_found',
        message: 'Assistant response not found',
      });
    }
    if (error instanceof IdempotencyConflictError) {
      throw new ConflictException({
        code: 'idempotency_conflict',
        message: 'Client message identifier conflicts with an existing message',
      });
    }
    if (error instanceof ImageAttachmentNotFoundError) {
      throw new NotFoundException({
        code: 'image_attachment_not_found',
        message: 'Image attachment not found',
      });
    }
    throw error;
  }
}
