import type { MemoryScope } from '../domain/memory-evolution';
import { hashMemoryEvolutionScope } from './memory-evolution-observation-eligibility.port';

export const MEMORY_EVOLUTION_WRITE_ELIGIBILITY = Symbol('MEMORY_EVOLUTION_WRITE_ELIGIBILITY');

export interface MemoryEvolutionWriteEligibilityPort {
  canWrite(scope: MemoryScope): boolean | Promise<boolean>;
}

export class DenyMemoryEvolutionWriteEligibility implements MemoryEvolutionWriteEligibilityPort {
  canWrite(): boolean {
    return false;
  }
}

export class ExactScopeMemoryEvolutionWriteEligibility implements MemoryEvolutionWriteEligibilityPort {
  private readonly scopes: ReadonlySet<string>;

  constructor(scopes: readonly MemoryScope[]) {
    this.scopes = new Set(scopes.map(scopeKey));
  }

  canWrite(scope: MemoryScope): boolean {
    return this.scopes.has(scopeKey(scope));
  }
}

export class HashedScopeMemoryEvolutionWriteEligibility implements MemoryEvolutionWriteEligibilityPort {
  private readonly allowed: ReadonlySet<string>;

  constructor(scopeHashes: readonly string[]) {
    this.allowed = new Set(scopeHashes);
  }

  canWrite(scope: MemoryScope): boolean {
    return this.allowed.has(hashMemoryEvolutionScope(scope));
  }
}

function scopeKey(scope: MemoryScope): string {
  return `${scope.ownerId.length}:${scope.ownerId}${scope.grimorioId.length}:${scope.grimorioId}`;
}
