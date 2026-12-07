import type { GrimorioLineage } from '../../domain/grimorio-lineage';

export const GRIMORIO_LINEAGE_REPOSITORY = Symbol('GRIMORIO_LINEAGE_REPOSITORY');

export interface GrimorioLineageRepository {
  getOrCreateDefault(ownerId: string, proposedId: string, now: Date): Promise<GrimorioLineage>;
}
