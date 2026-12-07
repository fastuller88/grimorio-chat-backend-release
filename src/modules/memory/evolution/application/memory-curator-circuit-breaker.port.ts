import type { MemoryScope } from '../domain/memory-evolution';

export const MEMORY_CURATOR_CIRCUIT_BREAKER = Symbol('MEMORY_CURATOR_CIRCUIT_BREAKER');
export type MemoryCircuitState = 'closed' | 'open' | 'half_open';

export interface MemoryCircuitBreakerPolicy {
  readonly failureThreshold: number;
  readonly failureWindowMs: number;
  readonly cooldownMs: number;
  readonly halfOpenProbes: number;
}

export type MemoryCircuitPermission =
  | {
      readonly outcome: 'allowed';
      readonly permitId: string;
      readonly state: 'closed' | 'half_open';
    }
  | { readonly outcome: 'denied'; readonly code: 'circuit_open' | 'repository_unavailable' };

export interface MemoryCuratorCircuitBreakerPort {
  acquire(
    scope: MemoryScope,
    now: Date,
    policy: MemoryCircuitBreakerPolicy,
  ): Promise<MemoryCircuitPermission>;
  recordSuccess(permitId: string, now: Date): Promise<void>;
  recordTransientFailure(
    permitId: string,
    now: Date,
    policy: MemoryCircuitBreakerPolicy,
  ): Promise<void>;
  releaseNeutral(permitId: string, now: Date): Promise<void>;
  deleteOwned(ownerId: string, grimorioId?: string): Promise<number>;
}
