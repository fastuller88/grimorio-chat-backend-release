import type {
  OstarContextPlan,
  OstarSourceTurnCandidate,
} from '../application/ostar/ostar-context-contracts';
import type {
  SABIO_OSTAR_CONVERSATIONAL_LATITUDE_ARTIFACTS,
  SABIO_OSTAR_CONVERSATIONAL_LATITUDE_CANDIDATE_ID,
  SABIO_OSTAR_CONVERSATIONAL_LATITUDE_CANDIDATE_STATUS,
} from '../application/ostar/sabio-ostar-conversational-latitude-candidate';
import { type PreparedOstarHistoricalKernelRequest } from './map-ostar-historical-kernel-to-openai';
import type { ResolvedInputImage } from '../application/language-model.port';
export interface PreparedOstarConversationalLatitudeRequest {
  readonly candidate: {
    readonly id: typeof SABIO_OSTAR_CONVERSATIONAL_LATITUDE_CANDIDATE_ID;
    readonly version: string;
    readonly status: typeof SABIO_OSTAR_CONVERSATIONAL_LATITUDE_CANDIDATE_STATUS;
  };
  readonly kernel: typeof SABIO_OSTAR_CONVERSATIONAL_LATITUDE_ARTIFACTS;
  readonly sourceOstarPlanHash: string;
  readonly planHash: string;
  readonly requestHash: string;
  readonly providerRequest: PreparedOstarHistoricalKernelRequest['providerRequest'];
  readonly diagnostics: PreparedOstarHistoricalKernelRequest['diagnostics'];
}
export declare function mapOstarConversationalLatitudeToOpenAI(
  plan: OstarContextPlan,
  options: {
    readonly model: string;
    readonly maxOutputTokens: number;
    readonly nativeStateTurns?: readonly OstarSourceTurnCandidate[];
  },
  resolvedInputImages?: readonly ResolvedInputImage[],
): PreparedOstarConversationalLatitudeRequest;
