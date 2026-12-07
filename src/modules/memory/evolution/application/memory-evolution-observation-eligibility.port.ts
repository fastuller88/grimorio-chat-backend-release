import { createHash } from 'node:crypto';
import type { MemoryScope } from '../domain/memory-evolution';

export const MEMORY_EVOLUTION_OBSERVATION_ELIGIBILITY = Symbol(
  'MEMORY_EVOLUTION_OBSERVATION_ELIGIBILITY',
);

export interface MemoryEvolutionObservationEligibilityPort {
  canObserve(scope: MemoryScope): boolean | Promise<boolean>;
}

export class HashedScopeMemoryEvolutionObservationEligibility implements MemoryEvolutionObservationEligibilityPort {
  private readonly allowed: ReadonlySet<string>;

  constructor(allowedScopeHashes: readonly string[]) {
    this.allowed = new Set(allowedScopeHashes);
  }

  canObserve(scope: MemoryScope): boolean {
    return this.allowed.has(hashMemoryEvolutionScope(scope));
  }
}

export function hashMemoryEvolutionScope(scope: MemoryScope): string {
  return createHash('sha256')
    .update(
      `${scope.ownerId.length}:${scope.ownerId}${scope.grimorioId.length}:${scope.grimorioId}`,
    )
    .digest('hex');
}
