import type {
  OstarContextLayer,
  OstarContextPlan,
  OstarSourceTurnCandidate,
} from '../application/ostar/ostar-context-contracts';
import type { ResolvedInputImage } from '../application/language-model.port';
import type {
  SABIO_OSTAR_HISTORICAL_KERNEL_ARTIFACTS,
  SABIO_OSTAR_HISTORICAL_KERNEL_CANDIDATE_ID,
  SABIO_OSTAR_HISTORICAL_KERNEL_CANDIDATE_STATUS,
} from '../application/ostar/sabio-ostar-historical-kernel-candidate';
export interface PreparedOstarHistoricalKernelRequest {
  readonly candidate: {
    readonly id: typeof SABIO_OSTAR_HISTORICAL_KERNEL_CANDIDATE_ID;
    readonly version: string;
    readonly status: typeof SABIO_OSTAR_HISTORICAL_KERNEL_CANDIDATE_STATUS;
  };
  readonly historicalKernel: typeof SABIO_OSTAR_HISTORICAL_KERNEL_ARTIFACTS;
  readonly sourceOstarPlanHash: string;
  readonly planHash: string;
  readonly requestHash: string;
  readonly providerRequest: PreparedOstarHistoricalKernelOpenAIRequest;
  readonly diagnostics: {
    readonly responseMode: OstarContextPlan['responseMode'];
    readonly responseModeGuidanceApplied: false;
    readonly selectedCountByLayer: Readonly<Record<OstarContextLayer, number>>;
    readonly selectedIds: readonly string[];
    readonly duplicateDocumentsAvoided: readonly {
      readonly id: string;
      readonly reason: 'duplicate_of_historical_foundation_or_identity';
      readonly coverage: number;
      readonly matchingKernelArtifacts: readonly (
        'sabio-approved-foundation-v1' | 'sabio-context-identity-v1'
      )[];
    }[];
    readonly currentMessageOccurrenceCount: 1;
    readonly providerPayloadContainsInternalIdentifiers: false;
  };
}
export interface PreparedOstarHistoricalKernelOpenAIRequest {
  readonly model: string;
  readonly instructions: string;
  readonly input: readonly (
    | {
        readonly role: 'developer' | 'user';
        readonly content: readonly {
          readonly type: 'input_text' | 'input_image';
          readonly text?: string;
          readonly image_url?: string;
          readonly detail?: 'auto';
          readonly prompt_cache_breakpoint?: Readonly<{
            mode: 'explicit';
          }>;
        }[];
      }
    | {
        readonly role: 'assistant';
        readonly content: string;
      }
  )[];
  readonly store: false;
  readonly max_output_tokens: number;
}
export declare function mapOstarHistoricalKernelToOpenAI(
  plan: OstarContextPlan,
  options: {
    readonly model: string;
    readonly maxOutputTokens: number;
    readonly nativeStateTurns?: readonly OstarSourceTurnCandidate[];
    readonly instructionsOverride?: string;
    readonly excludeKernelDuplicateDocuments?: boolean;
  },
  resolvedInputImages?: readonly ResolvedInputImage[],
): PreparedOstarHistoricalKernelRequest;
