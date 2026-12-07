import { Body, Controller, HttpCode, HttpStatus, Put, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { AuthenticatedUser } from '../../identity/api/authenticated-user';
import { OwnerAuthenticationGuard } from '../../identity/api/owner-authentication.guard';
import type { AuthenticatedUserContext } from '../../identity/application/authenticated-user-context';
import { BootstrapConversationUseCase } from '../application/bootstrap-conversation.use-case';
import type { AssistantResponse } from '../domain/assistant-response';
import type { Conversation } from '../domain/conversation';
import {
  BootstrapRequestDto,
  BootstrapResponseDto,
  type AssistantResponseDto,
} from './conversation.dtos';
import { TimelineCursorCodec } from './timeline-cursor.codec';

@ApiTags('bootstrap')
@ApiBearerAuth()
@UseGuards(OwnerAuthenticationGuard)
@ApiUnauthorizedResponse({ description: 'Authentication context is missing or invalid.' })
@ApiBadRequestResponse({ description: 'Request validation failed.' })
@Controller('bootstrap')
export class BootstrapController {
  constructor(
    private readonly bootstrapConversation: BootstrapConversationUseCase,
    private readonly timelineCursor: TimelineCursorCodec,
  ) {}

  @Put()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Initialize the authenticated owner conversation state idempotently',
    description:
      'Returns HTTP 200 with the canonical conversation, newest timeline page, and active response. The first call may create the canonical conversation atomically; repeated and concurrent calls return the same owned resource.',
  })
  @ApiBody({ required: false, type: BootstrapRequestDto })
  @ApiOkResponse({ type: BootstrapResponseDto })
  async bootstrap(
    @AuthenticatedUser() user: AuthenticatedUserContext,
    @Body() request: BootstrapRequestDto,
  ): Promise<BootstrapResponseDto> {
    void request;
    const result = await this.bootstrapConversation.execute(user.ownerId);
    return {
      conversation: this.mapConversation(result.conversation),
      timeline: {
        items: result.timeline.items.map((item) => ({
          ...item,
          createdAt: item.createdAt.toISOString(),
        })),
        nextCursor:
          result.timeline.nextPosition === null
            ? null
            : this.timelineCursor.encode(result.timeline.nextPosition),
      },
      activeResponse:
        result.activeResponse === null ? null : this.mapResponse(result.activeResponse),
    };
  }

  private mapConversation(conversation: Conversation): BootstrapResponseDto['conversation'] {
    return {
      id: conversation.id,
      createdAt: conversation.createdAt.toISOString(),
      updatedAt: (conversation.updatedAt ?? conversation.createdAt).toISOString(),
    };
  }

  private mapResponse(response: AssistantResponse): AssistantResponseDto {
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
      saved: false,
    };
  }
}
