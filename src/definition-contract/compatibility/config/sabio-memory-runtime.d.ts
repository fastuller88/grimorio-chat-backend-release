import type { EnvironmentName, SabioRuntimeProfileId } from './environment';
export interface SabioMemoryRuntimeDefinition {
  readonly explicitIntent: {
    readonly mode: 'governed-ostar' | 'disabled';
  };
  readonly livingMemory: {
    readonly mode: 'openai' | 'disabled';
    readonly model: string;
    readonly persistence: 'active' | 'disabled';
    readonly availability: 'development_only';
    readonly eligibility: 'hashed_scope_allowlist';
    readonly maximumCandidatesPerTurn: 1;
    readonly store: false;
    readonly maxRetries: 0;
    readonly dailyBudget: {
      readonly requests: 20;
      readonly inputTokens: 25000;
      readonly outputTokens: 8000;
      readonly costMicrounits: 50000;
    };
    readonly circuitBreaker: {
      readonly failureThreshold: 3;
      readonly failureWindowMs: 300000;
      readonly cooldownMs: 600000;
      readonly halfOpenProbes: 1;
    };
  };
}
export interface EffectiveSabioMemoryRuntime {
  readonly mode: 'off' | 'candidate_write';
  readonly curator: 'disabled' | 'openai';
  readonly model: string;
  readonly persistence: 'disabled' | 'active';
  readonly eligibility: 'none' | 'hashed_scope_allowlist';
  readonly store: false;
  readonly maxRetries: 0;
  readonly dailyBudget: SabioMemoryRuntimeDefinition['livingMemory']['dailyBudget'];
  readonly circuitBreaker: SabioMemoryRuntimeDefinition['livingMemory']['circuitBreaker'];
}
export declare function createSabioMemoryRuntimeDefinition(
  remote: boolean,
): SabioMemoryRuntimeDefinition;
export declare function resolveEffectiveSabioMemoryRuntime(
  profileId: SabioRuntimeProfileId,
  nodeEnvironment: EnvironmentName,
  eligibleScopeCount?: number,
): EffectiveSabioMemoryRuntime;
export declare function intersectSabioMemoryScopeHashes(
  observationScopeHashes: readonly string[],
  writeScopeHashes: readonly string[],
): readonly string[];
