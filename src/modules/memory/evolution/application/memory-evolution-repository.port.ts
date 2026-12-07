import type {
  EvolutionMemoryCandidate,
  MemoryScope,
  RelatedMemoryCandidate,
} from '../domain/memory-evolution';

export const MEMORY_EVOLUTION_REPOSITORY = Symbol('MEMORY_EVOLUTION_REPOSITORY');
export interface MemoryEvolutionRepository {
  createCandidate(
    candidate: EvolutionMemoryCandidate,
  ): Promise<'created' | 'existing' | 'conflict'>;
  findOwnedCandidate(id: string, scope: MemoryScope): Promise<EvolutionMemoryCandidate | null>;
  activateOwnedCandidate?(
    id: string,
    scope: MemoryScope,
    activatedAt: Date,
  ): Promise<EvolutionMemoryCandidate | null>;
  deleteOwnedCandidate(
    id: string,
    scope: MemoryScope,
    deletedAt: Date,
  ): Promise<'deleted' | 'existing' | 'not_found'>;
  applyCorrectionAtomically(
    targetMemoryId: string,
    expectedRevision: number,
    replacement: EvolutionMemoryCandidate,
    updatedAt: Date,
  ): Promise<'corrected' | 'already_applied' | 'conflict' | 'not_found'>;
  applyExactForgetAtomically(
    targetMemoryId: string,
    scope: MemoryScope,
    deletedAt: Date,
  ): Promise<'forgotten' | 'already_applied' | 'not_found'>;
  listEligibleRelatedCandidates(
    scope: MemoryScope,
    now: Date,
    limit: number,
    evidenceConversationId?: string,
  ): Promise<{
    readonly items: readonly RelatedMemoryCandidate[];
    readonly poolTruncated: boolean;
  }>;
  listOwnedActiveForContext?(input: {
    readonly scope: MemoryScope;
    readonly asOf: Date;
    readonly currentSourceMessageId: string;
    readonly limit: number;
  }): Promise<readonly EvolutionMemoryCandidate[]>;
}
