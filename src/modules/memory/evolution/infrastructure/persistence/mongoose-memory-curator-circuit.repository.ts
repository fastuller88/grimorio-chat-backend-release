import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { hashMemoryEvolutionScope } from '../../application/memory-evolution-observation-eligibility.port';
import type {
  MemoryCircuitBreakerPolicy,
  MemoryCircuitPermission,
  MemoryCuratorCircuitBreakerPort,
} from '../../application/memory-curator-circuit-breaker.port';
import {
  MemoryCuratorCircuitDocument,
  MemoryCuratorCircuitPermitDocument,
} from './memory-curator-circuit.schema';

@Injectable()
export class MongooseMemoryCuratorCircuitRepository implements MemoryCuratorCircuitBreakerPort {
  constructor(
    @InjectModel(MemoryCuratorCircuitDocument.name)
    private readonly circuits: Model<MemoryCuratorCircuitDocument>,
    @InjectModel(MemoryCuratorCircuitPermitDocument.name)
    private readonly permits: Model<MemoryCuratorCircuitPermitDocument>,
  ) {}
  async acquire(
    scope: Parameters<MemoryCuratorCircuitBreakerPort['acquire']>[0],
    now: Date,
    policy: MemoryCircuitBreakerPolicy,
  ): Promise<MemoryCircuitPermission> {
    try {
      const id = hashMemoryEvolutionScope(scope);
      await this.circuits
        .updateOne(
          { _id: id },
          {
            $setOnInsert: {
              scopeHash: id,
              ownerId: scope.ownerId,
              grimorioId: scope.grimorioId,
              state: 'closed',
              failureCount: 0,
              activeProbes: 0,
              revision: 0,
            },
          },
          { upsert: true },
        )
        .exec();
      const current = await this.circuits.findById(id).exec();
      if (current === null) return { outcome: 'denied', code: 'repository_unavailable' };
      let state: 'closed' | 'half_open';
      if (current.state === 'open') {
        if (
          current.openedAt === undefined ||
          now.getTime() < current.openedAt.getTime() + policy.cooldownMs
        )
          return { outcome: 'denied', code: 'circuit_open' };
        const transitioned = await this.circuits
          .findOneAndUpdate(
            { _id: id, state: 'open', revision: current.revision },
            { $set: { state: 'half_open', activeProbes: 1 }, $inc: { revision: 1 } },
            { returnDocument: 'after' },
          )
          .exec();
        if (transitioned === null) return this.acquire(scope, now, policy);
        state = 'half_open';
      } else if (current.state === 'half_open') {
        const probe = await this.circuits
          .findOneAndUpdate(
            { _id: id, state: 'half_open', activeProbes: { $lt: policy.halfOpenProbes } },
            { $inc: { activeProbes: 1, revision: 1 } },
            { returnDocument: 'after' },
          )
          .exec();
        if (probe === null) return { outcome: 'denied', code: 'circuit_open' };
        state = 'half_open';
      } else state = 'closed';
      const permitId = randomUUID();
      await this.permits.create({ _id: permitId, circuitId: id, state });
      return { outcome: 'allowed', permitId, state };
    } catch {
      return { outcome: 'denied', code: 'repository_unavailable' };
    }
  }
  async recordSuccess(permitId: string, now: Date): Promise<void> {
    void now;
    await this.finish(permitId, 'success');
  }
  async releaseNeutral(permitId: string, now: Date): Promise<void> {
    void now;
    await this.finish(permitId, 'neutral');
  }
  async recordTransientFailure(
    permitId: string,
    now: Date,
    policy: MemoryCircuitBreakerPolicy,
  ): Promise<void> {
    const permit = await this.permits.findByIdAndDelete(permitId).exec();
    if (permit === null) return;
    const circuit = await this.circuits.findById(permit.circuitId).exec();
    if (circuit === null) return;
    if (permit.state === 'half_open') {
      await this.circuits
        .updateOne(
          { _id: permit.circuitId },
          { $set: { state: 'open', openedAt: now, activeProbes: 0 }, $inc: { revision: 1 } },
        )
        .exec();
      return;
    }
    const within =
      circuit.windowStartedAt !== undefined &&
      now.getTime() - circuit.windowStartedAt.getTime() <= policy.failureWindowMs;
    const count = within ? circuit.failureCount + 1 : 1;
    await this.circuits
      .updateOne(
        { _id: permit.circuitId },
        {
          $set: {
            failureCount: count,
            windowStartedAt: within ? circuit.windowStartedAt : now,
            ...(count >= policy.failureThreshold ? { state: 'open', openedAt: now } : {}),
          },
          $inc: { revision: 1 },
        },
      )
      .exec();
  }
  async deleteOwned(ownerId: string, grimorioId?: string): Promise<number> {
    const filter = { ownerId, ...(grimorioId === undefined ? {} : { grimorioId }) };
    const rows = await this.circuits.find(filter, { _id: 1 }).lean().exec();
    await this.permits.deleteMany({ circuitId: { $in: rows.map((row) => row._id) } }).exec();
    return (await this.circuits.deleteMany(filter).exec()).deletedCount;
  }
  private async finish(permitId: string, outcome: 'success' | 'neutral'): Promise<void> {
    const permit = await this.permits.findByIdAndDelete(permitId).exec();
    if (permit === null) return;
    if (permit.state === 'half_open') {
      if (outcome === 'success')
        await this.circuits
          .updateOne(
            { _id: permit.circuitId },
            {
              $set: { state: 'closed', failureCount: 0, activeProbes: 0 },
              $unset: { openedAt: '', windowStartedAt: '' },
              $inc: { revision: 1 },
            },
          )
          .exec();
      else
        await this.circuits
          .updateOne({ _id: permit.circuitId }, { $inc: { activeProbes: -1, revision: 1 } })
          .exec();
    }
  }
}
