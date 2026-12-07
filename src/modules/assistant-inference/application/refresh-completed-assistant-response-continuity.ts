import type { AssistantResponseContinuityRefresher } from '../../conversations/application/assistant-response-continuity-refresher.port';
import type { CreateContinuityChapterUseCase } from './create-continuity-chapter.use-case';

export class RefreshCompletedAssistantResponseContinuity implements AssistantResponseContinuityRefresher {
  constructor(
    private readonly createContinuityChapter: Pick<CreateContinuityChapterUseCase, 'execute'>,
  ) {}

  async refreshCompleted(input: {
    readonly ownerId: string;
    readonly conversationId: string;
    readonly completedResponseId: string;
    readonly completedAt: Date;
  }): Promise<void> {
    await this.createContinuityChapter.execute({
      ownerId: input.ownerId,
      conversationId: input.conversationId,
      completedThroughTurnId: input.completedResponseId,
      asOf: input.completedAt,
    });
  }
}
