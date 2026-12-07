import type { OrganicLineageDisposition } from './evolve-organic-lineage';
export interface OrganicLineageObserverTurn {
  readonly label: string;
  readonly role: 'user' | 'assistant';
  readonly content: string;
}
export interface OrganicLineageObservationDecision {
  readonly kind: 'reinforcement' | 'contradiction' | 'refinement' | 'weakening' | 'no_signal';
  readonly dispositionKey: string | null;
  readonly context: string | null;
  readonly orientation: string | null;
  readonly evidenceLabels: readonly string[];
}
export interface OrganicLineageObserverPort {
  observe(input: {
    readonly turns: readonly OrganicLineageObserverTurn[];
    readonly dispositions: readonly OrganicLineageDisposition[];
  }): Promise<OrganicLineageObservationDecision>;
}
export declare const ORGANIC_LINEAGE_OBSERVER: unique symbol;
