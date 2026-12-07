import type {
  OstarContextPlan,
  OstarSourceTurnCandidate,
} from '../application/ostar/ostar-context-contracts';
import type {
  SABIO_OSTAR_NATURAL_POLICY_ARTIFACTS,
  SABIO_OSTAR_NATURAL_POLICY_CANDIDATE_ID,
  SABIO_OSTAR_NATURAL_POLICY_CANDIDATE_STATUS,
} from '../application/ostar/sabio-ostar-natural-policy-candidate';
import { type PreparedOstarHistoricalKernelRequest } from './map-ostar-historical-kernel-to-openai';
export interface PreparedOstarNaturalPolicyRequest {
  readonly candidate: {
    readonly id: typeof SABIO_OSTAR_NATURAL_POLICY_CANDIDATE_ID;
    readonly version: string;
    readonly status: typeof SABIO_OSTAR_NATURAL_POLICY_CANDIDATE_STATUS;
  };
  readonly kernel: typeof SABIO_OSTAR_NATURAL_POLICY_ARTIFACTS;
  readonly sourceOstarPlanHash: string;
  readonly planHash: string;
  readonly requestHash: string;
  readonly providerRequest: PreparedOstarHistoricalKernelRequest['providerRequest'];
  readonly diagnostics: PreparedOstarHistoricalKernelRequest['diagnostics'];
}
export declare function mapOstarNaturalPolicyToOpenAI(
  plan: OstarContextPlan,
  options: {
    readonly model: string;
    readonly maxOutputTokens: number;
    readonly nativeStateTurns?: readonly OstarSourceTurnCandidate[];
  },
): PreparedOstarNaturalPolicyRequest;
