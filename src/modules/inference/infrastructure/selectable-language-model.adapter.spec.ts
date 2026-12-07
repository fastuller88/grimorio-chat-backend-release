import type {
  LanguageModelInput,
  LanguageModelPort,
  LanguageModelStreamEvent,
} from '../application/language-model.port';
import { LanguageModelSelectionError } from '../application/language-model.port';
import { prepareModelRequest } from '../application/prepare-model-request';
import { SelectableLanguageModelAdapter } from './selectable-language-model.adapter';

class CapturingAdapter implements LanguageModelPort {
  input: LanguageModelInput | null = null;

  async *streamResponse(input: LanguageModelInput): AsyncIterable<LanguageModelStreamEvent> {
    await Promise.resolve();
    this.input = input;
    yield { type: 'completed', metadata: { model: input.model ?? 'missing' } };
  }
}

describe('SelectableLanguageModelAdapter', () => {
  const input: LanguageModelInput = {
    sourceMessageId: 'message-1',
    request: prepareModelRequest({ currentUserMessage: 'synthetic content' }),
    signal: new AbortController().signal,
  };

  it('routes an allowed per-request selection and passes the selected model', async () => {
    const deterministic = new CapturingAdapter();
    const openAI = new CapturingAdapter();
    const adapter = new SelectableLanguageModelAdapter(
      { mode: 'deterministic', model: 'gpt-small' },
      ['gpt-small', 'gpt-large'],
      deterministic,
      openAI,
    );

    await collect(
      adapter.streamResponse({
        ...input,
        selection: { mode: 'openai', model: 'gpt-large' },
      }),
    );

    expect(openAI.input).toMatchObject({ model: 'gpt-large' });
    expect(deterministic.input).toBeNull();
    expect(adapter.snapshot()).toEqual({
      defaultMode: 'deterministic',
      defaultModel: 'gpt-small',
      openAIAvailable: true,
      allowedModels: ['gpt-small', 'gpt-large'],
    });
  });

  it('rejects a model outside the server allowlist', () => {
    const adapter = new SelectableLanguageModelAdapter(
      { mode: 'deterministic', model: 'gpt-small' },
      ['gpt-small'],
      new CapturingAdapter(),
      new CapturingAdapter(),
    );

    expect(() => adapter.validateSelection({ mode: 'openai', model: 'gpt-unapproved' })).toThrow(
      new LanguageModelSelectionError('model_not_allowed'),
    );
  });

  it('keeps OpenAI unavailable when no usable credential configured it', () => {
    const adapter = new SelectableLanguageModelAdapter(
      { mode: 'deterministic', model: 'gpt-small' },
      ['gpt-small'],
      new CapturingAdapter(),
      null,
    );

    expect(() => adapter.validateSelection({ mode: 'openai', model: 'gpt-small' })).toThrow(
      new LanguageModelSelectionError('openai_unavailable'),
    );
  });
});

async function collect(stream: AsyncIterable<LanguageModelStreamEvent>): Promise<void> {
  for await (const event of stream) void event;
}
