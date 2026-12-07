export const AUDIO_TRANSCRIBER = Symbol('AUDIO_TRANSCRIBER');
export const IMAGE_INTERPRETER = Symbol('IMAGE_INTERPRETER');
export const TEMPORARY_MEDIA_REQUEST_REPOSITORY = Symbol('TEMPORARY_MEDIA_REQUEST_REPOSITORY');

export interface TemporaryMediaFile {
  bytes: Buffer;
  mimeType: string;
  filename: string;
}

export interface AudioTranscriberPort {
  transcribe(input: {
    file: TemporaryMediaFile;
    language?: string;
    signal: AbortSignal;
  }): Promise<string>;
}

export interface ImageInterpreterPort {
  interpret(input: {
    file: TemporaryMediaFile;
    instruction?: string;
    signal: AbortSignal;
  }): Promise<string>;
}

export type TemporaryMediaKind = 'audio_transcription' | 'image_interpretation';

export type BeginTemporaryMediaRequestResult =
  | { state: 'acquired' }
  | { state: 'completed'; text: string }
  | { state: 'pending' }
  | { state: 'conflict' };

export interface TemporaryMediaRequestRepository {
  begin(input: {
    ownerId: string;
    kind: TemporaryMediaKind;
    clientRequestId: string;
    inputHash: string;
    now: Date;
    expiresAt: Date;
  }): Promise<BeginTemporaryMediaRequestResult>;
  findCompleted(input: {
    ownerId: string;
    kind: TemporaryMediaKind;
    clientRequestId: string;
    inputHash: string;
  }): Promise<{ state: 'completed'; text: string } | { state: 'pending' } | { state: 'conflict' }>;
  complete(input: {
    ownerId: string;
    kind: TemporaryMediaKind;
    clientRequestId: string;
    inputHash: string;
    text: string;
  }): Promise<void>;
  abandon(input: {
    ownerId: string;
    kind: TemporaryMediaKind;
    clientRequestId: string;
    inputHash: string;
  }): Promise<void>;
}
