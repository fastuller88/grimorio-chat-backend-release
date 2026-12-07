import type { OrganicLineageGuidance } from '../application/lineage/prepare-organic-lineage-guidance';
import type { ResolvedInputImage } from '../application/language-model.port';
import type { OstarContextPlan } from '../application/ostar/ostar-context-contracts';
import { type PreparedOstarConversationalLatitudeRequest } from './map-ostar-conversational-latitude-to-openai';
export interface PreparedOstarOrganicLineageRequest extends Omit<
  PreparedOstarConversationalLatitudeRequest,
  'candidate' | 'planHash'
> {
  readonly candidate: {
    readonly id: 'sabio-ostar-context-v1-organic-lineage';
    readonly version: '1.0.0';
    readonly status: 'experimental_not_active';
  };
  readonly planHash: string;
  readonly organicLineageDiagnostics: Readonly<{
    guidanceKind: OrganicLineageGuidance['kind'];
  }>;
}
export declare function mapOstarOrganicLineageToOpenAI(
  plan: OstarContextPlan,
  options: {
    readonly model: string;
    readonly maxOutputTokens: number;
    readonly guidance: OrganicLineageGuidance;
  },
  resolvedInputImages?: readonly ResolvedInputImage[],
): PreparedOstarOrganicLineageRequest;
export declare function guidanceAppendix(guidance: OrganicLineageGuidance): string | undefined;
