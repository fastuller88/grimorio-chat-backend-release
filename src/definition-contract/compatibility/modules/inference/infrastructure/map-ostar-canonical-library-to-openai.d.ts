import type { OrganicLineageGuidance } from '../application/lineage/prepare-organic-lineage-guidance';
import type { ResolvedInputImage } from '../application/language-model.port';
import type { OstarContextPlan } from '../application/ostar/ostar-context-contracts';
import { type PreparedOstarHistoricalKernelRequest } from './map-ostar-historical-kernel-to-openai';
export interface PreparedOstarCanonicalLibraryRequest {
  readonly candidate: {
    readonly id: 'sabio-canonical-library-runtime-v1';
    readonly version: '1.0.0';
    readonly status: 'experimental_not_active';
  };
  readonly sourceOstarPlanHash: string;
  readonly planHash: string;
  readonly requestHash: string;
  readonly providerRequest: PreparedOstarCanonicalLibraryOpenAIRequest;
  readonly diagnostics: PreparedOstarHistoricalKernelRequest['diagnostics'];
}
export interface PreparedOstarCanonicalLibraryOpenAIRequest extends Omit<
  PreparedOstarHistoricalKernelRequest['providerRequest'],
  'instructions'
> {
  readonly instructions?: undefined;
  readonly prompt_cache_key: string;
  readonly prompt_cache_options: Readonly<{
    mode: 'explicit';
    ttl: '30m';
  }>;
}
export declare function mapOstarCanonicalLibraryToOpenAI(
  plan: OstarContextPlan,
  options: {
    readonly model: string;
    readonly maxOutputTokens: number;
    readonly guidance?: OrganicLineageGuidance;
  },
  resolvedInputImages?: readonly ResolvedInputImage[],
): PreparedOstarCanonicalLibraryRequest;
