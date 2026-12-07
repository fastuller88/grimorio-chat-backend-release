import type { OrganicLineageDisposition } from './evolve-organic-lineage';
export type OrganicLineageTurnKind =
  'reflective' | 'ordinary' | 'corrective' | 'practical' | 'high_stakes';
export type OrganicLineageGuidance =
  | Readonly<{
      kind: 'continuity';
      maturity: 'tentative' | 'established';
      orientation: string;
    }>
  | Readonly<{
      kind: 'creative_latitude';
    }>
  | Readonly<{
      kind: 'base_only';
    }>;
export declare function prepareOrganicLineageGuidance(input: {
  readonly ownerId: string;
  readonly relationshipId: string;
  readonly turnKind: OrganicLineageTurnKind;
  readonly relevantDispositions: readonly OrganicLineageDisposition[];
}): OrganicLineageGuidance;
