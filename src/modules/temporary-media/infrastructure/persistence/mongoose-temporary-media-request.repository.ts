import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import type {
  BeginTemporaryMediaRequestResult,
  TemporaryMediaKind,
  TemporaryMediaRequestRepository,
} from '../../application/temporary-media.ports';
import {
  TemporaryMediaRequestDocument,
  type TemporaryMediaRequestHydratedDocument,
} from './temporary-media-request.schema';

@Injectable()
export class MongooseTemporaryMediaRequestRepository implements TemporaryMediaRequestRepository {
  constructor(
    @InjectModel(TemporaryMediaRequestDocument.name)
    private readonly model: Model<TemporaryMediaRequestHydratedDocument>,
  ) {}

  async begin(
    input: Parameters<TemporaryMediaRequestRepository['begin']>[0],
  ): Promise<BeginTemporaryMediaRequestResult> {
    try {
      await this.model.create({
        ...input,
        status: 'processing',
        text: null,
        createdAt: input.now,
      });
      return { state: 'acquired' };
    } catch (error: unknown) {
      if (!isDuplicateKey(error)) throw error;
      const existing = await this.find(input);
      if (existing === null || existing.inputHash !== input.inputHash) return { state: 'conflict' };
      return existing.status === 'completed' && existing.text !== null
        ? { state: 'completed', text: existing.text }
        : { state: 'pending' };
    }
  }

  async findCompleted(
    input: Parameters<TemporaryMediaRequestRepository['findCompleted']>[0],
  ): Promise<{ state: 'completed'; text: string } | { state: 'pending' } | { state: 'conflict' }> {
    const existing = await this.find(input);
    if (existing === null || existing.inputHash !== input.inputHash) return { state: 'conflict' };
    return existing.status === 'completed' && existing.text !== null
      ? { state: 'completed', text: existing.text }
      : { state: 'pending' };
  }

  async complete(input: Parameters<TemporaryMediaRequestRepository['complete']>[0]): Promise<void> {
    await this.model.updateOne(
      {
        ownerId: input.ownerId,
        kind: input.kind,
        clientRequestId: input.clientRequestId,
        inputHash: input.inputHash,
        status: 'processing',
      },
      { $set: { status: 'completed', text: input.text } },
    );
  }

  async abandon(input: Parameters<TemporaryMediaRequestRepository['abandon']>[0]): Promise<void> {
    await this.model.deleteOne({ ...input, status: 'processing' });
  }

  private find(input: {
    ownerId: string;
    kind: TemporaryMediaKind;
    clientRequestId: string;
  }): Promise<TemporaryMediaRequestHydratedDocument | null> {
    return this.model
      .findOne({
        ownerId: input.ownerId,
        kind: input.kind,
        clientRequestId: input.clientRequestId,
      })
      .exec();
  }
}

function isDuplicateKey(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
}
