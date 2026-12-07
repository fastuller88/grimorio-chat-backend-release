import type { ResolvedInputImage } from '../application/language-model.port';
import type { OstarContextPlan } from '../application/ostar/ostar-context-contracts';
import { type PreparedOstarHistoricalKernelRequest } from './map-ostar-historical-kernel-to-openai';
export interface PreparedOstarSabioOrganismRequest {
  readonly candidate: {
    readonly id: 'sabio-organism-runtime-v1';
    readonly version: '1.11.0';
    readonly status: 'experimental_not_active';
  };
  readonly sourceOstarPlanHash: string;
  readonly planHash: string;
  readonly requestHash: string;
  readonly providerRequest: PreparedOstarSabioOrganismOpenAIRequest;
  readonly diagnostics: PreparedOstarHistoricalKernelRequest['diagnostics'] & {
    readonly permanentDocumentCount: 5;
    readonly narrativeDocumentCount: 2;
    readonly selectorProviderCalls: 0;
  };
}
export interface PreparedOstarSabioOrganismOpenAIRequest extends Omit<
  PreparedOstarHistoricalKernelRequest['providerRequest'],
  'instructions'
> {
  readonly instructions: string;
  readonly prompt_cache_key: string;
  readonly prompt_cache_options: Readonly<{
    mode: 'explicit';
    ttl: '30m';
  }>;
}
export declare function mapOstarSabioOrganismToOpenAI(
  plan: OstarContextPlan,
  options: {
    readonly model: string;
    readonly maxOutputTokens: number;
  },
  resolvedInputImages?: readonly ResolvedInputImage[],
): PreparedOstarSabioOrganismRequest;
