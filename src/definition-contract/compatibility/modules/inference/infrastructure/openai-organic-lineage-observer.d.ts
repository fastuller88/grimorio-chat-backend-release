import type {
  OrganicLineageObservationDecision,
  OrganicLineageObserverPort,
} from '../application/lineage/organic-lineage-observer.port';
export interface OrganicLineageObserverResponsesClient {
  create(body: Readonly<Record<string, unknown>>): Promise<{
    output_text?: string;
  }>;
}
export declare class OpenAIOrganicLineageObserver implements OrganicLineageObserverPort {
  private readonly responses;
  private readonly model;
  constructor(responses: OrganicLineageObserverResponsesClient, model: string);
  observe(
    input: Parameters<OrganicLineageObserverPort['observe']>[0],
  ): Promise<OrganicLineageObservationDecision>;
  private observationRequest;
  private matchRequest;
}
export declare class UnavailableOrganicLineageObserver implements OrganicLineageObserverPort {
  observe(): Promise<OrganicLineageObservationDecision>;
}
