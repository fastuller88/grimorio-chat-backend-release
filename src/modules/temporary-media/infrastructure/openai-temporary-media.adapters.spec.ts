import {
  OpenAIAudioTranscriberAdapter,
  OpenAIImageInterpreterAdapter,
} from './openai-temporary-media.adapters';

describe('OpenAI temporary media adapters', () => {
  it('maps completed audio bytes without writing a local file', async () => {
    const create = jest.fn().mockResolvedValue({ text: 'hola' });
    const adapter = new OpenAIAudioTranscriberAdapter({ create }, 'gpt-transcribe');
    const signal = new AbortController().signal;

    await expect(
      adapter.transcribe({
        file: { bytes: Buffer.from('audio'), mimeType: 'audio/webm', filename: 'voice.webm' },
        language: 'es',
        signal,
      }),
    ).resolves.toBe('hola');
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ model: 'gpt-transcribe', language: 'es' }),
      { signal },
    );
  });

  it('sends an image as an ephemeral data URL with storage disabled', async () => {
    const create = jest.fn().mockResolvedValue({ output_text: 'una escena' });
    const adapter = new OpenAIImageInterpreterAdapter({ create }, 'gpt-5-mini');
    const signal = new AbortController().signal;
    const imageUrlMatcher: unknown = expect.stringMatching(/^data:image\/png;base64,/u);

    await expect(
      adapter.interpret({
        file: { bytes: Buffer.from('image'), mimeType: 'image/png', filename: 'scene.png' },
        instruction: 'Describe con cuidado',
        signal,
      }),
    ).resolves.toBe('una escena');
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'gpt-5-mini',
        store: false,
        input: [
          {
            role: 'user',
            content: [
              { type: 'input_text', text: 'Describe con cuidado' },
              expect.objectContaining({
                type: 'input_image',
                image_url: imageUrlMatcher,
              }),
            ],
          },
        ],
      }),
      { signal },
    );
  });
});
