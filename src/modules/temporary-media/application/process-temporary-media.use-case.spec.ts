import { InterpretImageUseCase, TranscribeAudioUseCase } from './process-temporary-media.use-case';
import { TemporaryMediaIdempotencyConflictError } from './temporary-media.errors';
import type {
  BeginTemporaryMediaRequestResult,
  TemporaryMediaKind,
  TemporaryMediaRequestRepository,
} from './temporary-media.ports';

class MemoryRequestRepository implements TemporaryMediaRequestRepository {
  readonly records = new Map<string, { inputHash: string; text?: string }>();

  begin(
    input: Parameters<TemporaryMediaRequestRepository['begin']>[0],
  ): Promise<BeginTemporaryMediaRequestResult> {
    const key = this.key(input.ownerId, input.kind, input.clientRequestId);
    const current = this.records.get(key);
    if (current === undefined) {
      this.records.set(key, { inputHash: input.inputHash });
      return Promise.resolve({ state: 'acquired' });
    }
    if (current.inputHash !== input.inputHash) return Promise.resolve({ state: 'conflict' });
    return Promise.resolve(
      current.text === undefined
        ? { state: 'pending' }
        : { state: 'completed', text: current.text },
    );
  }

  findCompleted(
    input: Parameters<TemporaryMediaRequestRepository['findCompleted']>[0],
  ): ReturnType<TemporaryMediaRequestRepository['findCompleted']> {
    const current = this.records.get(this.key(input.ownerId, input.kind, input.clientRequestId));
    if (current === undefined || current.inputHash !== input.inputHash) {
      return Promise.resolve({ state: 'conflict' } as const);
    }
    return Promise.resolve(
      current.text === undefined
        ? ({ state: 'pending' } as const)
        : ({ state: 'completed', text: current.text } as const),
    );
  }

  complete(input: Parameters<TemporaryMediaRequestRepository['complete']>[0]): Promise<void> {
    this.records.set(this.key(input.ownerId, input.kind, input.clientRequestId), {
      inputHash: input.inputHash,
      text: input.text,
    });
    return Promise.resolve();
  }

  abandon(input: Parameters<TemporaryMediaRequestRepository['abandon']>[0]): Promise<void> {
    this.records.delete(this.key(input.ownerId, input.kind, input.clientRequestId));
    return Promise.resolve();
  }

  private key(ownerId: string, kind: TemporaryMediaKind, clientRequestId: string): string {
    return `${ownerId}:${kind}:${clientRequestId}`;
  }
}

describe('temporary media processing', () => {
  it('transcribes once, clears uploaded bytes, and returns the cached text on equivalent retry', async () => {
    const repository = new MemoryRequestRepository();
    const transcribe = jest.fn().mockResolvedValue(' texto hablado ');
    const useCase = new TranscribeAudioUseCase(repository, 60_000, { transcribe });
    const firstBytes = Buffer.from('audio-one');

    await expect(
      useCase.execute({
        ownerId: 'owner-a',
        clientRequestId: 'audio-1',
        file: { bytes: firstBytes, mimeType: 'audio/webm', filename: 'voice.webm' },
        language: 'es',
      }),
    ).resolves.toEqual({ text: 'texto hablado' });
    expect(firstBytes.every((byte) => byte === 0)).toBe(true);

    await expect(
      useCase.execute({
        ownerId: 'owner-a',
        clientRequestId: 'audio-1',
        file: { bytes: Buffer.from('audio-one'), mimeType: 'audio/webm', filename: 'retry.webm' },
        language: 'es',
      }),
    ).resolves.toEqual({ text: 'texto hablado' });
    expect(transcribe).toHaveBeenCalledTimes(1);
  });

  it('rejects semantic reuse of a client identifier', async () => {
    const repository = new MemoryRequestRepository();
    const useCase = new InterpretImageUseCase(repository, 60_000, {
      interpret: jest.fn().mockResolvedValue('una imagen'),
    });
    const base = {
      ownerId: 'owner-a',
      clientRequestId: 'image-1',
      instruction: 'Describe',
    };
    await useCase.execute({
      ...base,
      file: { bytes: Buffer.from('image-one'), mimeType: 'image/png', filename: 'one.png' },
    });

    await expect(
      useCase.execute({
        ...base,
        file: { bytes: Buffer.from('image-two'), mimeType: 'image/png', filename: 'two.png' },
      }),
    ).rejects.toBeInstanceOf(TemporaryMediaIdempotencyConflictError);
  });

  it('keeps identical client identifiers isolated by owner and media kind', async () => {
    const repository = new MemoryRequestRepository();
    const transcribe = jest.fn().mockResolvedValue('audio');
    const interpret = jest.fn().mockResolvedValue('image');
    const audio = new TranscribeAudioUseCase(repository, 60_000, { transcribe });
    const image = new InterpretImageUseCase(repository, 60_000, { interpret });

    await audio.execute({
      ownerId: 'owner-a',
      clientRequestId: 'same-id',
      file: { bytes: Buffer.from('one'), mimeType: 'audio/webm', filename: 'one.webm' },
    });
    await audio.execute({
      ownerId: 'owner-b',
      clientRequestId: 'same-id',
      file: { bytes: Buffer.from('two'), mimeType: 'audio/webm', filename: 'two.webm' },
    });
    await image.execute({
      ownerId: 'owner-a',
      clientRequestId: 'same-id',
      file: { bytes: Buffer.from('three'), mimeType: 'image/png', filename: 'three.png' },
    });

    expect(transcribe).toHaveBeenCalledTimes(2);
    expect(interpret).toHaveBeenCalledTimes(1);
  });
});
