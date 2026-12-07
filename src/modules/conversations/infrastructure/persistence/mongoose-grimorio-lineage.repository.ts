import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { GrimorioLineageRepository } from '../../application/ports/grimorio-lineage-repository';
import type { GrimorioLineage } from '../../domain/grimorio-lineage';
import { GrimorioLineageDocument } from './grimorio-lineage.schema';

@Injectable()
export class MongooseGrimorioLineageRepository implements GrimorioLineageRepository {
  constructor(
    @InjectModel(GrimorioLineageDocument.name)
    private readonly lineages: Model<GrimorioLineageDocument>,
  ) {}

  async getOrCreateDefault(
    ownerId: string,
    proposedId: string,
    now: Date,
  ): Promise<GrimorioLineage> {
    const existing = await this.findDefault(ownerId);
    if (existing !== null) return existing;
    try {
      const created = await this.lineages.create({
        _id: proposedId,
        ownerId,
        status: 'active',
        isDefault: true,
        createdAt: now,
        updatedAt: now,
      });
      return this.map(created);
    } catch (error: unknown) {
      if (!isDuplicateKeyError(error)) throw error;
      const concurrent = await this.findDefault(ownerId);
      if (concurrent === null) throw error;
      return concurrent;
    }
  }

  private async findDefault(ownerId: string): Promise<GrimorioLineage | null> {
    const document = await this.lineages
      .findOne({ ownerId, status: 'active', isDefault: true })
      .exec();
    return document === null ? null : this.map(document);
  }
  private map(document: GrimorioLineageDocument): GrimorioLineage {
    return {
      id: document._id,
      ownerId: document.ownerId,
      status: document.status,
      isDefault: document.isDefault,
      createdAt: document.createdAt,
      updatedAt: document.updatedAt,
    };
  }
}
function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
}
