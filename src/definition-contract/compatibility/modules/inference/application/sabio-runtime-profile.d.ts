import { sabioRuntimeProfileIds, type SabioRuntimeProfileId } from '../../../config/environment';
import { type SabioMemoryRuntimeDefinition } from '../../../config/sabio-memory-runtime';
export { sabioRuntimeProfileIds };
export type { SabioRuntimeProfileId };
export declare const SABIO_RUNTIME_PROFILE: unique symbol;
export interface SabioCanonicalHistoryLimits {
  readonly maxMessages: number;
  readonly maxEstimatedTokens: number;
}
export interface SabioRuntimeProfile {
  readonly id: SabioRuntimeProfileId;
  readonly version: '1.0.0' | '1.1.0' | '1.2.0' | '1.3.0' | '1.11.0';
  readonly contentHash: string;
  readonly generator: {
    readonly mode: 'openai' | 'deterministic';
    readonly model: string;
    readonly reasoningEffort: 'low' | 'medium';
    readonly verbosity: 'low' | 'medium' | 'high';
    readonly maxOutputTokens: number;
    readonly store: false;
    readonly maxRetries: 0;
  };
  readonly kernel: readonly {
    readonly kind: 'foundation' | 'identity' | 'conversation_policy';
    readonly id: string;
    readonly version: string;
    readonly contentHash: string;
  }[];
  readonly context: {
    readonly candidateId:
      'sabio-ostar-context-v1' | 'sabio-canonical-library-v1' | 'sabio-organism-v1';
    readonly nativeHistoryLimit: {
      readonly maxTurns: number;
      readonly maxEstimatedTokens: number;
    };
    readonly selector:
      | {
          readonly mode: 'openai' | 'deterministic';
          readonly primaryModel: string;
          readonly fallbackModel: string;
          readonly store: false;
          readonly maxRetries: 0;
        }
      | {
          readonly mode: 'disabled';
          readonly primaryModel: null;
          readonly fallbackModel: null;
          readonly store: false;
          readonly maxRetries: 0;
        };
  };
  readonly canonicalLibrary?: {
    readonly releaseVersion: 'semilla-sabio-v3' | 'semilla-sabio-v15';
    readonly deliveryMode: 'semantic_selection' | 'fixed_organism';
    readonly baseDocumentVersionIds: readonly string[];
    readonly contextualDocumentVersionIds: readonly string[];
    readonly selectionPolicy?: {
      readonly id: 'canonical-library-selection-v2';
      readonly version: '2.0.0';
      readonly routingIndexId: 'semilla-sabio-canonical-selection-v2';
      readonly routingIndexVersion: '2.0.0';
    };
  };
  readonly extensions: {
    readonly mode: 'enabled' | 'disabled';
    readonly memory: 'enabled' | 'disabled';
    readonly continuity: 'enabled' | 'disabled';
    readonly lineage: 'enabled' | 'disabled';
  };
  readonly continuity: {
    readonly mode: 'openai' | 'disabled';
    readonly model: string;
    readonly store: false;
    readonly maxRetries: 0;
  };
  readonly memory: SabioMemoryRuntimeDefinition;
  readonly lineage: {
    readonly mode: 'openai' | 'disabled';
    readonly model: string;
    readonly maxTurns: number;
    readonly maxCharactersPerTurn: number;
    readonly maxCharactersTotal: number;
    readonly store: false;
    readonly maxRetries: 0;
  };
}
export declare function resolveSabioRuntimeProfile(
  id: SabioRuntimeProfileId,
  canonicalHistoryLimits?: SabioCanonicalHistoryLimits,
): SabioRuntimeProfile;
