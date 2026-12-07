import {
  type OrganicLineageDisposition,
  type OrganicLineageEvolution,
  type OrganicLineageSignal,
} from './evolve-organic-lineage';
export declare const ORGANIC_LINEAGE_STORE: unique symbol;
export interface OrganicLineageLaboratorySnapshot {
  readonly dispositions: readonly OrganicLineageDisposition[];
  readonly lastObservation: Readonly<{
    responseId: string;
    outcome: 'reinforcement' | 'contradiction' | 'refinement' | 'weakening' | 'no_signal';
    observedAt: string;
  }> | null;
}
export interface OrganicLineageStorePort {
  list(
    ownerId: string,
    relationshipId: string,
  ): OrganicLineageLaboratorySnapshot | Promise<OrganicLineageLaboratorySnapshot>;
  save(disposition: OrganicLineageDisposition): boolean | Promise<boolean>;
  evolve(signal: OrganicLineageSignal): OrganicLineageEvolution | Promise<OrganicLineageEvolution>;
  find(
    ownerId: string,
    relationshipId: string,
    key: string,
  ): OrganicLineageDisposition | undefined | Promise<OrganicLineageDisposition | undefined>;
  hasObservedResponse(
    ownerId: string,
    relationshipId: string,
    responseId: string,
  ): boolean | Promise<boolean>;
  claimObservation(input: {
    readonly ownerId: string;
    readonly relationshipId: string;
    readonly responseId: string;
    readonly observedAt: string;
  }): boolean | Promise<boolean>;
  recordObservation(input: {
    readonly ownerId: string;
    readonly relationshipId: string;
    readonly responseId: string;
    readonly outcome: NonNullable<OrganicLineageLaboratorySnapshot['lastObservation']>['outcome'];
    readonly observedAt: string;
  }): void | Promise<void>;
}
export declare class OrganicLineageLaboratoryStore implements OrganicLineageStorePort {
  private readonly dispositions;
  private readonly observations;
  private readonly observedResponseIds;
  list(ownerId: string, relationshipId: string): OrganicLineageLaboratorySnapshot;
  save(disposition: OrganicLineageDisposition): boolean;
  evolve(signal: OrganicLineageSignal): OrganicLineageEvolution;
  find(ownerId: string, relationshipId: string, key: string): OrganicLineageDisposition | undefined;
  hasObservedResponse(_ownerId: string, _relationshipId: string, responseId: string): boolean;
  claimObservation(input: {
    readonly ownerId: string;
    readonly relationshipId: string;
    readonly responseId: string;
    readonly observedAt: string;
  }): boolean;
  recordObservation(input: {
    readonly ownerId: string;
    readonly relationshipId: string;
    readonly responseId: string;
    readonly outcome: NonNullable<OrganicLineageLaboratorySnapshot['lastObservation']>['outcome'];
    readonly observedAt: string;
  }): void;
}
