export const APPROVED_GRIMORIO_CONTEXT_PORT = Symbol('APPROVED_GRIMORIO_CONTEXT_PORT');

export type ApprovedGrimorioContextMode = 'distillation' | 'exact-fragment';

export interface ApprovedGrimorioContextDocument {
  readonly id: string;
  readonly title: string;
  readonly aliases: readonly string[];
  readonly tags: readonly string[];
  readonly semanticDescription: string;
  readonly releaseId: string;
  readonly releaseVersion: string;
  readonly documentVersionId: string;
  readonly mode: ApprovedGrimorioContextMode;
  readonly status: 'published';
  readonly version: number;
  readonly content: string;
  readonly contentHash: string;
  readonly sourceProvenance: {
    readonly kind: 'reviewed-distillation' | 'published-grimorio-document';
    readonly source: string;
  };
  readonly availableFrom: Date;
  readonly trust: 'human-approved-distillation' | 'human-approved-exact-fragment';
}

export interface ApprovedGrimorioContextPort {
  readApproved(asOf: Date): Promise<readonly ApprovedGrimorioContextDocument[]>;
}
