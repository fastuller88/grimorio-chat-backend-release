import type {
  LanguageModelCatalog,
  LanguageModelCatalogSnapshot,
  ModelRoutingInput,
  LanguageModelPort,
  LanguageModelSelection,
  LanguageModelStreamEvent,
} from '../../../definition-contract/language-model-transport';
import { LanguageModelSelectionError } from '../../../definition-contract/language-model-transport';

export class SelectableLanguageModelAdapter<TInput extends ModelRoutingInput>
  implements LanguageModelPort<TInput>, LanguageModelCatalog
{
  constructor(
    private readonly defaultSelection: LanguageModelSelection,
    private readonly allowedModels: readonly string[],
    private readonly deterministic: LanguageModelPort<TInput>,
    private readonly openAI: LanguageModelPort<TInput> | null,
  ) {}

  snapshot(): LanguageModelCatalogSnapshot {
    return {
      defaultMode: this.defaultSelection.mode,
      defaultModel: this.defaultSelection.model,
      openAIAvailable: this.openAI !== null,
      allowedModels: [...this.allowedModels],
    };
  }

  validateSelection<T extends LanguageModelSelection>(selection: T): T {
    if (!this.allowedModels.includes(selection.model)) {
      throw new LanguageModelSelectionError('model_not_allowed');
    }
    if (selection.mode === 'openai' && this.openAI === null) {
      throw new LanguageModelSelectionError('openai_unavailable');
    }
    return { ...selection };
  }

  async *streamResponse(input: TInput): AsyncIterable<LanguageModelStreamEvent> {
    const selection = this.validateSelection(input.selection ?? this.defaultSelection);
    const adapter = selection.mode === 'openai' ? this.openAI : this.deterministic;
    if (adapter === null) {
      throw new LanguageModelSelectionError('openai_unavailable');
    }
    yield* adapter.streamResponse({ ...input, model: selection.model });
  }
}
