import type { AssistantResponse } from '../domain/assistant-response';
import type { AssistantResponseInferenceSelection } from '../domain/assistant-response';
import {
  AssistantResponseAlreadyActiveError,
  AssistantResponseIdempotencyConflictError,
  AssistantResponseSourceMessageNotFoundError,
  ConversationNotFoundError,
} from './conversation.errors';
import type { AssistantResponseRepository } from './ports/assistant-response-repository';
import type { Clock } from './ports/clock';
import type { ConversationRepository } from './ports/conversation-repository';
import type { IdGenerator } from './ports/id-generator';

export interface CreateAssistantResponseInput {
  ownerId: string;
  conversationId: string;
  clientResponseId: string;
  sourceMessageId: string;
  inferenceSelection?: AssistantResponseInferenceSelection;
}

export interface CreateAssistantResponseOutput {
  created: boolean;
  response: AssistantResponse;
}

export class CreateAssistantResponseUseCase {
  constructor(
    private readonly conversations: ConversationRepository,
    private readonly responses: AssistantResponseRepository,
    private readonly idGenerator: IdGenerator,
    private readonly clock: Clock,
    private readonly serverInferenceSelection: AssistantResponseInferenceSelection,
  ) {}

  async execute(input: CreateAssistantResponseInput): Promise<CreateAssistantResponseOutput> {
    const conversation = await this.conversations.findOwnedById(
      input.conversationId,
      input.ownerId,
    );
    if (conversation === null) {
      throw new ConversationNotFoundError();
    }
    const sourceMessage = await this.conversations.findOwnedUserMessageById(
      input.sourceMessageId,
      input.conversationId,
      input.ownerId,
    );
    if (sourceMessage === null) {
      throw new AssistantResponseSourceMessageNotFoundError();
    }
    const inferenceSelection = input.inferenceSelection ?? this.serverInferenceSelection;
    const response: AssistantResponse = {
      id: this.idGenerator.generate(),
      ownerId: input.ownerId,
      conversationId: input.conversationId,
      clientResponseId: input.clientResponseId,
      sourceMessageId: sourceMessage.id,
      status: 'pending',
      content: '',
      sequence: 0,
      failureCode: null,
      failureDiagnosticCode: null,
      usage: null,
      knowledgeProvenance: null,
      contextProvenance: null,
      pendingContextEvents: [],
      inferenceSelection: { ...inferenceSelection },
      createdAt: this.clock.now(),
      startedAt: null,
      finishedAt: null,
    };
    const result = await this.responses.create(response);
    if (result.outcome === 'active_conflict') {
      throw new AssistantResponseAlreadyActiveError();
    }
    if (result.outcome === 'conflict') {
      throw new AssistantResponseIdempotencyConflictError();
    }
    return { created: result.outcome === 'created', response: result.response };
  }
}
