import type {
  PrepareAssistantContextInput,
  PrepareAssistantContextResult,
} from './prepare-assistant-context.use-case';
import type { PrepareAssistantContextUseCase } from './prepare-assistant-context.use-case';

export class PrepareAssistantRuntimeContextUseCase {
  constructor(private readonly prepareContext: PrepareAssistantContextUseCase) {}

  execute(input: PrepareAssistantContextInput): Promise<PrepareAssistantContextResult> {
    return this.prepareContext.execute(input);
  }
}
