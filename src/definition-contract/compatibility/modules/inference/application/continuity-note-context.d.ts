export declare const CONTINUITY_NOTE_MAX_CHARACTERS: number;
export interface ContinuityNoteContext {
  readonly kind: 'continuity_note';
  readonly authority: 'application_context';
  readonly trust: 'lossy_non_authoritative';
  readonly asOf: string;
  readonly content: string;
}
export declare function createContinuityNoteContext(input: {
  readonly asOf: Date;
  readonly content: string;
}): ContinuityNoteContext;
export declare function validateContinuityNoteContext(context: ContinuityNoteContext): void;
