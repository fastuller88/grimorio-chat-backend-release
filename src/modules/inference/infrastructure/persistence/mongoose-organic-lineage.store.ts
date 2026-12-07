import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import {
  evolveOrganicLineage,
  type OrganicLineageDisposition,
  type OrganicLineageEvolution,
  type OrganicLineageSignal,
} from '../../application/lineage/evolve-organic-lineage';
import type {
  OrganicLineageLaboratorySnapshot,
  OrganicLineageStorePort,
} from '../../application/lineage/organic-lineage-laboratory.store';
import {
  OrganicLineageDispositionDocument,
  OrganicLineageObservationDocument,
} from './organic-lineage.schema';

@Injectable()
export class MongooseOrganicLineageStore implements OrganicLineageStorePort {
  constructor(
    @InjectModel(OrganicLineageDispositionDocument.name)
    private readonly dispositions: Model<OrganicLineageDispositionDocument>,
    @InjectModel(OrganicLineageObservationDocument.name)
    private readonly observations: Model<OrganicLineageObservationDocument>,
  ) {}

  async list(ownerId: string, relationshipId: string): Promise<OrganicLineageLaboratorySnapshot> {
    const [dispositions, lastObservation] = await Promise.all([
      this.dispositions.find({ ownerId, relationshipId }).sort({ lastEvolvedAt: -1 }).lean().exec(),
      this.observations.findOne({ ownerId, relationshipId }).sort({ observedAt: -1 }).lean().exec(),
    ]);
    return Object.freeze({
      dispositions: Object.freeze(dispositions.map((item) => this.mapDisposition(item))),
      lastObservation:
        lastObservation === null
          ? null
          : Object.freeze({
              responseId: lastObservation.responseId,
              outcome: lastObservation.outcome,
              observedAt: lastObservation.observedAt.toISOString(),
            }),
    });
  }

  async find(
    ownerId: string,
    relationshipId: string,
    key: string,
  ): Promise<OrganicLineageDisposition | undefined> {
    const item = await this.dispositions.findOne({ ownerId, relationshipId, key }).lean().exec();
    return item === null ? undefined : this.mapDisposition(item);
  }

  async save(disposition: OrganicLineageDisposition): Promise<boolean> {
    const document = this.toDocument(disposition);
    if (disposition.version === 1) {
      try {
        const result = await this.dispositions.updateOne(
          {
            ownerId: disposition.ownerId,
            relationshipId: disposition.relationshipId,
            key: disposition.key,
          },
          { $setOnInsert: document },
          { upsert: true, runValidators: true },
        );
        return result.upsertedCount === 1;
      } catch (error: unknown) {
        if (!this.isDuplicateKey(error)) throw error;
        return false;
      }
    }
    const result = await this.dispositions
      .updateOne(
        {
          ownerId: disposition.ownerId,
          relationshipId: disposition.relationshipId,
          key: disposition.key,
          version: disposition.version - 1,
        },
        { $set: document },
        { runValidators: true },
      )
      .exec();
    return result.modifiedCount === 1;
  }

  async evolve(signal: OrganicLineageSignal): Promise<OrganicLineageEvolution> {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const current = await this.find(signal.ownerId, signal.relationshipId, signal.dispositionKey);
      const evolution = evolveOrganicLineage(current, signal);
      if (evolution.status === 'unchanged') return evolution;
      if (await this.save(evolution.disposition)) return evolution;
    }
    throw new Error('Organic lineage evolution did not converge');
  }

  async hasObservedResponse(
    ownerId: string,
    relationshipId: string,
    responseId: string,
  ): Promise<boolean> {
    return (
      (await this.observations.exists({ ownerId, relationshipId, responseId }).exec()) !== null
    );
  }

  async claimObservation(
    input: Parameters<OrganicLineageStorePort['claimObservation']>[0],
  ): Promise<boolean> {
    try {
      await this.observations.create({
        ownerId: input.ownerId,
        relationshipId: input.relationshipId,
        responseId: input.responseId,
        outcome: 'no_signal',
        observedAt: new Date(input.observedAt),
      });
      return true;
    } catch (error: unknown) {
      if (!this.isDuplicateKey(error)) throw error;
      return false;
    }
  }

  async recordObservation(
    input: Parameters<OrganicLineageStorePort['recordObservation']>[0],
  ): Promise<void> {
    const updated = await this.observations
      .updateOne(
        {
          ownerId: input.ownerId,
          relationshipId: input.relationshipId,
          responseId: input.responseId,
        },
        { $set: { outcome: input.outcome, observedAt: new Date(input.observedAt) } },
        { runValidators: true },
      )
      .exec();
    if (updated.matchedCount === 1) return;
    try {
      await this.observations.create({
        ownerId: input.ownerId,
        relationshipId: input.relationshipId,
        responseId: input.responseId,
        outcome: input.outcome,
        observedAt: new Date(input.observedAt),
      });
    } catch (error: unknown) {
      if (!this.isDuplicateKey(error)) throw error;
    }
  }

  private toDocument(disposition: OrganicLineageDisposition): OrganicLineageDispositionDocument {
    return {
      ownerId: disposition.ownerId,
      relationshipId: disposition.relationshipId,
      key: disposition.key,
      version: disposition.version,
      state: disposition.state,
      orientation: disposition.orientation,
      contexts: [...disposition.contexts],
      reinforcementSignalIds: [...disposition.reinforcementSignalIds],
      reinforcementEpisodeIds: [...disposition.reinforcementEpisodeIds],
      weakeningSignalIds: [...disposition.weakeningSignalIds],
      contradictionSignalIds: [...disposition.contradictionSignalIds],
      lastEvolvedAt: new Date(disposition.lastEvolvedAt),
    };
  }

  private mapDisposition(item: OrganicLineageDispositionDocument): OrganicLineageDisposition {
    return Object.freeze({
      key: item.key,
      ownerId: item.ownerId,
      relationshipId: item.relationshipId,
      version: item.version,
      state: item.state,
      orientation: item.orientation,
      contexts: Object.freeze([...item.contexts]),
      reinforcementSignalIds: Object.freeze([...item.reinforcementSignalIds]),
      reinforcementEpisodeIds: Object.freeze([...item.reinforcementEpisodeIds]),
      weakeningSignalIds: Object.freeze([...item.weakeningSignalIds]),
      contradictionSignalIds: Object.freeze([...item.contradictionSignalIds]),
      lastEvolvedAt: new Date(item.lastEvolvedAt).toISOString(),
    });
  }

  private isDuplicateKey(error: unknown): boolean {
    return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
  }
}
