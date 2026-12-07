import OpenAI, { toFile } from 'openai';
import type { ResponseCreateParamsNonStreaming } from 'openai/resources/responses/responses';

import { TemporaryMediaUnavailableError } from '../application/temporary-media.errors';
import type {
  AudioTranscriberPort,
  ImageInterpreterPort,
  TemporaryMediaFile,
} from '../application/temporary-media.ports';

export interface OpenAIAudioClient {
  create(
    input: {
      file: Awaited<ReturnType<typeof toFile>>;
      model: string;
      language?: string;
    },
    options: { signal: AbortSignal },
  ): Promise<{ text: string }>;
}

export interface OpenAIVisionClient {
  create(
    input: ResponseCreateParamsNonStreaming,
    options: { signal: AbortSignal },
  ): Promise<{
    output_text: string;
  }>;
}

export class OpenAIAudioTranscriberAdapter implements AudioTranscriberPort {
  constructor(
    private readonly client: OpenAIAudioClient,
    private readonly model: string,
  ) {}

  async transcribe(input: {
    file: TemporaryMediaFile;
    language?: string;
    signal: AbortSignal;
  }): Promise<string> {
    try {
      const file = await toFile(input.file.bytes, input.file.filename, {
        type: input.file.mimeType,
      });
      const result = await this.client.create(
        {
          file,
          model: this.model,
          ...(input.language === undefined ? {} : { language: input.language }),
        },
        { signal: input.signal },
      );
      return result.text;
    } catch (error: unknown) {
      if (error instanceof OpenAI.APIError || error instanceof TypeError) {
        throw new TemporaryMediaUnavailableError();
      }
      throw error;
    }
  }
}

export class OpenAIImageInterpreterAdapter implements ImageInterpreterPort {
  constructor(
    private readonly client: OpenAIVisionClient,
    private readonly model: string,
  ) {}

  async interpret(input: {
    file: TemporaryMediaFile;
    instruction?: string;
    signal: AbortSignal;
  }): Promise<string> {
    const instruction =
      input.instruction ??
      'Describe only what is visibly supported by this image in concise Spanish. Preserve uncertainty and do not identify people.';
    try {
      const result = await this.client.create(
        {
          model: this.model,
          input: [
            {
              role: 'user',
              content: [
                { type: 'input_text', text: instruction },
                {
                  type: 'input_image',
                  image_url: `data:${input.file.mimeType};base64,${input.file.bytes.toString('base64')}`,
                  detail: 'auto',
                },
              ],
            },
          ],
          max_output_tokens: 500,
          store: false,
        },
        { signal: input.signal },
      );
      return result.output_text;
    } catch (error: unknown) {
      if (error instanceof OpenAI.APIError || error instanceof TypeError) {
        throw new TemporaryMediaUnavailableError();
      }
      throw error;
    }
  }
}

export class FakeTemporaryMediaAdapter implements AudioTranscriberPort, ImageInterpreterPort {
  transcribe(): Promise<string> {
    return Promise.resolve('Transcripción sintética para pruebas.');
  }

  interpret(): Promise<string> {
    return Promise.resolve('Interpretación sintética de la imagen para pruebas.');
  }
}

export class UnavailableTemporaryMediaAdapter
  implements AudioTranscriberPort, ImageInterpreterPort
{
  transcribe(): Promise<string> {
    return Promise.reject(new TemporaryMediaUnavailableError());
  }

  interpret(): Promise<string> {
    return Promise.reject(new TemporaryMediaUnavailableError());
  }
}
