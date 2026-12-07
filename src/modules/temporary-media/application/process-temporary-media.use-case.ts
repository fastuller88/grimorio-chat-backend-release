import { createHash } from 'node:crypto';

import {
  TemporaryMediaEmptyResultError,
  TemporaryMediaIdempotencyConflictError,
  TemporaryMediaProcessingError,
} from './temporary-media.errors';
import type {
  AudioTranscriberPort,
  ImageInterpreterPort,
  TemporaryMediaFile,
  TemporaryMediaKind,
  TemporaryMediaRequestRepository,
} from './temporary-media.ports';

const WAIT_ATTEMPTS = 20;
const WAIT_MS = 50;

abstract class ProcessTemporaryMediaUseCase {
  constructor(
    private readonly kind: TemporaryMediaKind,
    private readonly repository: TemporaryMediaRequestRepository,
    private readonly retentionMs: number,
  ) {}

  protected async executeIdempotently(input: {
    ownerId: string;
    clientRequestId: string;
    file: TemporaryMediaFile;
    semanticInput?: string;
    process: (signal: AbortSignal) => Promise<string>;
  }): Promise<{ text: string }> {
    const inputHash = createHash('sha256')
      .update(this.kind)
      .update('\0')
      .update(input.file.mimeType)
      .update('\0')
      .update(input.semanticInput ?? '')
      .update('\0')
      .update(input.file.bytes)
      .digest('hex');
    const now = new Date();
    const begin = await this.repository.begin({
      ownerId: input.ownerId,
      kind: this.kind,
      clientRequestId: input.clientRequestId,
      inputHash,
      now,
      expiresAt: new Date(now.getTime() + this.retentionMs),
    });
    if (begin.state === 'conflict') throw new TemporaryMediaIdempotencyConflictError();
    if (begin.state === 'completed') return { text: begin.text };
    if (begin.state === 'pending') {
      return this.waitForResult({ ...input, inputHash });
    }

    const controller = new AbortController();
    try {
      const text = (await input.process(controller.signal)).trim();
      if (text.length === 0) throw new TemporaryMediaEmptyResultError();
      await this.repository.complete({
        ownerId: input.ownerId,
        kind: this.kind,
        clientRequestId: input.clientRequestId,
        inputHash,
        text,
      });
      return { text };
    } catch (error: unknown) {
      await this.repository.abandon({
        ownerId: input.ownerId,
        kind: this.kind,
        clientRequestId: input.clientRequestId,
        inputHash,
      });
      throw error;
    } finally {
      controller.abort();
      input.file.bytes.fill(0);
    }
  }

  private async waitForResult(input: {
    ownerId: string;
    clientRequestId: string;
    inputHash: string;
    file: TemporaryMediaFile;
  }): Promise<{ text: string }> {
    input.file.bytes.fill(0);
    for (let attempt = 0; attempt < WAIT_ATTEMPTS; attempt += 1) {
      await new Promise<void>((resolve) => setTimeout(resolve, WAIT_MS));
      const result = await this.repository.findCompleted({
        ownerId: input.ownerId,
        kind: this.kind,
        clientRequestId: input.clientRequestId,
        inputHash: input.inputHash,
      });
      if (result.state === 'conflict') throw new TemporaryMediaIdempotencyConflictError();
      if (result.state === 'completed') return { text: result.text };
    }
    throw new TemporaryMediaProcessingError();
  }
}

export class TranscribeAudioUseCase extends ProcessTemporaryMediaUseCase {
  constructor(
    repository: TemporaryMediaRequestRepository,
    retentionMs: number,
    private readonly transcriber: AudioTranscriberPort,
  ) {
    super('audio_transcription', repository, retentionMs);
  }

  execute(input: {
    ownerId: string;
    clientRequestId: string;
    file: TemporaryMediaFile;
    language?: string;
  }): Promise<{ text: string }> {
    return this.executeIdempotently({
      ...input,
      ...(input.language === undefined ? {} : { semanticInput: input.language }),
      process: (signal) =>
        this.transcriber.transcribe({
          file: input.file,
          signal,
          ...(input.language === undefined ? {} : { language: input.language }),
        }),
    });
  }
}

export class InterpretImageUseCase extends ProcessTemporaryMediaUseCase {
  constructor(
    repository: TemporaryMediaRequestRepository,
    retentionMs: number,
    private readonly interpreter: ImageInterpreterPort,
  ) {
    super('image_interpretation', repository, retentionMs);
  }

  execute(input: {
    ownerId: string;
    clientRequestId: string;
    file: TemporaryMediaFile;
    instruction?: string;
  }): Promise<{ text: string }> {
    return this.executeIdempotently({
      ...input,
      ...(input.instruction === undefined ? {} : { semanticInput: input.instruction }),
      process: (signal) =>
        this.interpreter.interpret({
          file: input.file,
          signal,
          ...(input.instruction === undefined ? {} : { instruction: input.instruction }),
        }),
    });
  }
}
