export type OrganicLineageSignalKind =
  'reinforcement' | 'contradiction' | 'refinement' | 'weakening' | 'no_signal';
export interface OrganicLineageSignal {
  readonly id: string;
  readonly ownerId: string;
  readonly relationshipId: string;
  readonly dispositionKey: string;
  readonly episodeId: string;
  readonly kind: OrganicLineageSignalKind;
  readonly authority: 'explicit' | 'behavioral';
  readonly context: string;
  readonly orientation?: string;
  readonly evidenceHash: string;
  readonly occurredAt: string;
}
export interface OrganicLineageDisposition {
  readonly key: string;
  readonly ownerId: string;
  readonly relationshipId: string;
  readonly version: number;
  readonly state: 'emerging' | 'mature' | 'fading' | 'suspended';
  readonly orientation: string;
  readonly contexts: readonly string[];
  readonly reinforcementSignalIds: readonly string[];
  readonly reinforcementEpisodeIds: readonly string[];
  readonly weakeningSignalIds: readonly string[];
  readonly contradictionSignalIds: readonly string[];
  readonly lastEvolvedAt: string;
}
export type OrganicLineageEvolution =
  | Readonly<{
      status: 'unchanged';
      disposition?: OrganicLineageDisposition;
    }>
  | Readonly<{
      status: 'evolved';
      disposition: OrganicLineageDisposition;
    }>;
export declare function evolveOrganicLineage(
  current: OrganicLineageDisposition | undefined,
  signal: OrganicLineageSignal,
): OrganicLineageEvolution;
