import { getConnectionToken, getModelToken } from '@nestjs/mongoose';
import type { Connection, Model } from 'mongoose';
import {
  createTestApplication,
  closeTestApplication,
  type TestApplication,
} from '../support/create-test-application';
import {
  MEMORY_PILOT_BUDGET,
  type MemoryPilotBudgetPort,
} from '../../src/modules/memory/evolution/application/memory-pilot-budget.port';
import {
  MEMORY_CURATOR_CIRCUIT_BREAKER,
  type MemoryCuratorCircuitBreakerPort,
} from '../../src/modules/memory/evolution/application/memory-curator-circuit-breaker.port';
import { MemoryPilotBudgetDocument } from '../../src/modules/memory/evolution/infrastructure/persistence/memory-pilot-budget.schema';
import { MemoryCuratorCircuitDocument } from '../../src/modules/memory/evolution/infrastructure/persistence/memory-curator-circuit.schema';
import { UserMessageOutboxDocument } from '../../src/modules/conversations/infrastructure/persistence/user-message-outbox.schema';

describe('memory pilot safety repositories', () => {
  let testApplication: TestApplication;
  let budget: MemoryPilotBudgetPort;
  let breaker: MemoryCuratorCircuitBreakerPort;
  let budgets: Model<MemoryPilotBudgetDocument>;
  let circuits: Model<MemoryCuratorCircuitDocument>;
  let outbox: Model<UserMessageOutboxDocument>;
  let connection: Connection;
  const scope = { ownerId: 'synthetic-owner-a', grimorioId: 'synthetic-grimorio-a' };
  const now = new Date('2026-07-22T12:00:00.000Z');
  beforeAll(async () => {
    testApplication = await createTestApplication();
    budget = testApplication.app.get(MEMORY_PILOT_BUDGET);
    breaker = testApplication.app.get(MEMORY_CURATOR_CIRCUIT_BREAKER);
    budgets = testApplication.app.get(getModelToken(MemoryPilotBudgetDocument.name));
    circuits = testApplication.app.get(getModelToken(MemoryCuratorCircuitDocument.name));
    outbox = testApplication.app.get(getModelToken(UserMessageOutboxDocument.name));
    connection = testApplication.app.get(getConnectionToken());
    await Promise.all([budgets.init(), circuits.init(), outbox.init()]);
  });
  beforeEach(async () =>
    Promise.all([budgets.deleteMany({}), circuits.deleteMany({}), outbox.deleteMany({})]),
  );
  afterAll(async () => closeTestApplication(testApplication));

  it('physically creates the absolute TTL index and never assigns purgeAt to processable events', async () => {
    const indexes = await outbox.collection.indexes();
    expect(indexes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: { purgeAt: 1 }, expireAfterSeconds: 0 }),
      ]),
    );
    await outbox.create({
      _id: 'pending',
      eventType: 'conversation.user_message_created.v1',
      schemaVersion: 1,
      messageId: 'm1',
      conversationId: 'c1',
      ownerId: scope.ownerId,
      status: 'pending',
      attemptCount: 0,
      availableAt: now,
      createdAt: now,
      updatedAt: now,
      revision: 0,
    });
    await outbox.create({
      _id: 'completed',
      eventType: 'conversation.user_message_created.v1',
      schemaVersion: 1,
      messageId: 'm2',
      conversationId: 'c1',
      ownerId: scope.ownerId,
      status: 'completed',
      attemptCount: 1,
      availableAt: now,
      createdAt: now,
      updatedAt: now,
      revision: 1,
      purgeAt: new Date(now.getTime() - 1),
    });
    expect((await outbox.findById('pending').lean())?.purgeAt).toBeUndefined();
    await connection.db?.admin().command({ setParameter: 1, ttlMonitorSleepSecs: 1 });
    for (
      let index = 0;
      index < 20 && (await outbox.exists({ _id: 'completed' })) !== null;
      index += 1
    )
      await new Promise((resolve) => setTimeout(resolve, 250));
    expect(await outbox.exists({ _id: 'completed' })).toBeNull();
    expect(await outbox.exists({ _id: 'pending' })).not.toBeNull();
  });

  it('reserves atomically, idempotently, enforces independent limits, and blocks unknown pricing', async () => {
    const input = {
      scope,
      now,
      estimatedInputTokens: 10,
      maximumOutputTokens: 20,
      estimatedCostMicrounits: 0,
      limits: { requests: 1, inputTokens: 10, outputTokens: 20, costMicrounits: 0 },
    };
    const concurrent = await Promise.all([
      budget.reserve({ ...input, attemptKey: 'a' }),
      budget.reserve({ ...input, attemptKey: 'b' }),
    ]);
    expect(concurrent.filter((value) => value.outcome === 'reserved')).toHaveLength(1);
    const winner = concurrent.find((value) => value.outcome === 'reserved')!;
    const winnerKey = concurrent[0].outcome === 'reserved' ? 'a' : 'b';
    expect(await budget.reserve({ ...input, attemptKey: winnerKey })).toMatchObject({
      outcome: 'already_reserved',
    });
    await expect(
      budget.reserve({
        ...input,
        attemptKey: 'pricing',
        estimatedCostMicrounits: null,
        limits: { ...input.limits, requests: 2, costMicrounits: 1 },
      }),
    ).resolves.toEqual({ outcome: 'denied', code: 'pricing_unavailable' });
    const reserved = winner.outcome === 'reserved' ? winner : undefined;
    if (reserved !== undefined) {
      await expect(
        budget.reconcile({
          reservationId: reserved.reservationId,
          inputTokens: 3,
          outputTokens: 4,
          actualCostMicrounits: 0,
          reconciledAt: now,
        }),
      ).resolves.toBe(true);
      await expect(
        budget.reconcile({
          reservationId: reserved.reservationId,
          inputTokens: 0,
          outputTokens: 0,
          actualCostMicrounits: 0,
          reconciledAt: now,
        }),
      ).resolves.toBe(false);
    }
    expect(await budgets.findOne().lean()).toMatchObject({
      inputTokens: 3,
      outputTokens: 4,
      costMicrounits: 0,
    });
    const inputScope = { ownerId: scope.ownerId, grimorioId: 'synthetic-input-limit' };
    await expect(
      budget.reserve({
        ...input,
        scope: inputScope,
        attemptKey: 'input',
        estimatedInputTokens: 11,
        limits: { ...input.limits, requests: 2 },
      }),
    ).resolves.toEqual({ outcome: 'denied', code: 'input_limit' });
    const outputScope = { ownerId: scope.ownerId, grimorioId: 'synthetic-output-limit' };
    await expect(
      budget.reserve({
        ...input,
        scope: outputScope,
        attemptKey: 'output',
        maximumOutputTokens: 21,
        limits: { ...input.limits, requests: 2 },
      }),
    ).resolves.toEqual({ outcome: 'denied', code: 'output_limit' });
  });

  it('opens, admits one half-open probe after cooldown, resets on success, and deletes exact owner scope', async () => {
    const policy = {
      failureThreshold: 1,
      failureWindowMs: 1_000,
      cooldownMs: 1_000,
      halfOpenProbes: 1,
    };
    const first = await breaker.acquire(scope, now, policy);
    expect(first.outcome).toBe('allowed');
    if (first.outcome === 'allowed')
      await breaker.recordTransientFailure(first.permitId, now, policy);
    await expect(breaker.acquire(scope, new Date(now.getTime() + 999), policy)).resolves.toEqual({
      outcome: 'denied',
      code: 'circuit_open',
    });
    const probes = await Promise.all([
      breaker.acquire(scope, new Date(now.getTime() + 1_000), policy),
      breaker.acquire(scope, new Date(now.getTime() + 1_000), policy),
    ]);
    expect(probes.filter((value) => value.outcome === 'allowed')).toHaveLength(1);
    const probe = probes.find((value) => value.outcome === 'allowed');
    if (probe?.outcome === 'allowed') await breaker.recordSuccess(probe.permitId, now);
    await expect(breaker.acquire(scope, now, policy)).resolves.toMatchObject({
      outcome: 'allowed',
      state: 'closed',
    });
    await breaker.acquire(
      { ownerId: 'synthetic-owner-b', grimorioId: scope.grimorioId },
      now,
      policy,
    );
    expect(await breaker.deleteOwned(scope.ownerId, scope.grimorioId)).toBe(1);
    expect(await circuits.countDocuments()).toBe(1);
  });

  it('enforces the approved daily request and USD 0.05 limits under concurrency', async () => {
    const approvedScope = {
      ownerId: 'synthetic-approved-owner',
      grimorioId: 'synthetic-approved-grimorio',
    };
    const attempts = await Promise.all(
      Array.from({ length: 21 }, (_, index) =>
        budget.reserve({
          scope: approvedScope,
          attemptKey: `approved-${index}`,
          now,
          estimatedInputTokens: 1,
          maximumOutputTokens: 1,
          estimatedCostMicrounits: 2_500,
          limits: {
            requests: 20,
            inputTokens: 25_000,
            outputTokens: 8_000,
            costMicrounits: 50_000,
          },
        }),
      ),
    );
    expect(attempts.filter((value) => value.outcome === 'reserved')).toHaveLength(20);
    expect(attempts.filter((value) => value.outcome === 'denied')).toHaveLength(1);
    expect(await budgets.findOne({ ownerId: approvedScope.ownerId }).lean()).toMatchObject({
      requestCount: 20,
      costMicrounits: 50_000,
    });
  });
});
