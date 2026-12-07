import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { Connection, Model } from 'mongoose';
import { hashMemoryEvolutionScope } from '../../application/memory-evolution-observation-eligibility.port';
import type {
  MemoryPilotBudgetPort,
  MemoryPilotBudgetReservation,
} from '../../application/memory-pilot-budget.port';
import {
  MemoryPilotBudgetDocument,
  MemoryPilotBudgetReservationDocument,
} from './memory-pilot-budget.schema';

@Injectable()
export class MongooseMemoryPilotBudgetRepository implements MemoryPilotBudgetPort {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(MemoryPilotBudgetDocument.name)
    private readonly budgets: Model<MemoryPilotBudgetDocument>,
    @InjectModel(MemoryPilotBudgetReservationDocument.name)
    private readonly reservations: Model<MemoryPilotBudgetReservationDocument>,
  ) {}

  async reserve(
    input: Parameters<MemoryPilotBudgetPort['reserve']>[0],
  ): Promise<MemoryPilotBudgetReservation> {
    if (input.limits.costMicrounits > 0 && input.estimatedCostMicrounits === null)
      return { outcome: 'denied', code: 'pricing_unavailable' };
    const windowStart = new Date(
      Date.UTC(input.now.getUTCFullYear(), input.now.getUTCMonth(), input.now.getUTCDate()),
    );
    const scopeHash = hashMemoryEvolutionScope(input.scope);
    const budgetId = `${scopeHash}:${windowStart.toISOString()}`;
    const reservationId = randomUUID();
    const cost = input.estimatedCostMicrounits ?? 0;
    const session = await this.connection.startSession();
    try {
      let result: MemoryPilotBudgetReservation = {
        outcome: 'denied',
        code: 'repository_unavailable',
      };
      await session.withTransaction(async () => {
        const existing = await this.reservations
          .findOne({ budgetId, attemptKey: input.attemptKey })
          .session(session)
          .exec();
        if (existing !== null) {
          result = { outcome: 'already_reserved', reservationId: existing._id };
          return;
        }
        await this.budgets
          .updateOne(
            { _id: budgetId },
            {
              $setOnInsert: {
                scopeHash,
                ownerId: input.scope.ownerId,
                grimorioId: input.scope.grimorioId,
                windowStart,
                requestCount: 0,
                inputTokens: 0,
                outputTokens: 0,
                costMicrounits: 0,
              },
            },
            { upsert: true, session },
          )
          .exec();
        const updated = await this.budgets
          .findOneAndUpdate(
            {
              _id: budgetId,
              requestCount: { $lt: input.limits.requests },
              inputTokens: { $lte: input.limits.inputTokens - input.estimatedInputTokens },
              outputTokens: { $lte: input.limits.outputTokens - input.maximumOutputTokens },
              costMicrounits: { $lte: input.limits.costMicrounits - cost },
            },
            {
              $inc: {
                requestCount: 1,
                inputTokens: input.estimatedInputTokens,
                outputTokens: input.maximumOutputTokens,
                costMicrounits: cost,
              },
            },
            { session, returnDocument: 'after' },
          )
          .exec();
        if (updated === null) {
          const current = await this.budgets.findById(budgetId).session(session).exec();
          if (current !== null && current.requestCount >= input.limits.requests)
            result = { outcome: 'denied', code: 'request_limit' };
          else if (
            current !== null &&
            current.inputTokens + input.estimatedInputTokens > input.limits.inputTokens
          )
            result = { outcome: 'denied', code: 'input_limit' };
          else if (
            current !== null &&
            current.outputTokens + input.maximumOutputTokens > input.limits.outputTokens
          )
            result = { outcome: 'denied', code: 'output_limit' };
          else result = { outcome: 'denied', code: 'cost_limit' };
          return;
        }
        await this.reservations.create(
          [
            {
              _id: reservationId,
              budgetId,
              attemptKey: input.attemptKey,
              reservedInputTokens: input.estimatedInputTokens,
              reservedOutputTokens: input.maximumOutputTokens,
              reservedCostMicrounits: cost,
              reconciled: false,
            },
          ],
          { session },
        );
        result = { outcome: 'reserved', reservationId };
      });
      return result;
    } catch {
      const existing = await this.reservations
        .findOne({ budgetId, attemptKey: input.attemptKey })
        .exec();
      if (existing !== null) return { outcome: 'already_reserved', reservationId: existing._id };
      return { outcome: 'denied', code: 'repository_unavailable' };
    } finally {
      await session.endSession();
    }
  }

  async reconcile(input: Parameters<MemoryPilotBudgetPort['reconcile']>[0]): Promise<boolean> {
    const session = await this.connection.startSession();
    try {
      let changed = false;
      await session.withTransaction(async () => {
        const reservation = await this.reservations
          .findOneAndUpdate(
            { _id: input.reservationId, reconciled: false },
            { $set: { reconciled: true } },
            { session, returnDocument: 'before' },
          )
          .exec();
        if (reservation === null) return;
        const actualCost = input.actualCostMicrounits ?? reservation.reservedCostMicrounits;
        await this.budgets
          .updateOne(
            { _id: reservation.budgetId },
            {
              $inc: {
                inputTokens: Math.max(0, input.inputTokens) - reservation.reservedInputTokens,
                outputTokens: Math.max(0, input.outputTokens) - reservation.reservedOutputTokens,
                costMicrounits: Math.max(0, actualCost) - reservation.reservedCostMicrounits,
              },
            },
            { session },
          )
          .exec();
        changed = true;
      });
      return changed;
    } finally {
      await session.endSession();
    }
  }

  async deleteOwned(ownerId: string, grimorioId?: string): Promise<number> {
    const filter = { ownerId, ...(grimorioId === undefined ? {} : { grimorioId }) };
    const rows = await this.budgets.find(filter, { _id: 1 }).lean().exec();
    const ids = rows.map((row) => row._id);
    const [budgets] = await Promise.all([
      this.budgets.deleteMany(filter).exec(),
      this.reservations.deleteMany({ budgetId: { $in: ids } }).exec(),
    ]);
    return budgets.deletedCount;
  }
}
