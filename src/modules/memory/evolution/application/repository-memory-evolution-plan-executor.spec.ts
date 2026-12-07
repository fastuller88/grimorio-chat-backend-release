import { NoopMemoryEvolutionPlanExecutor } from './noop-memory-evolution-plan-executor';
import type { MemoryEvolutionRepository } from './memory-evolution-repository.port';
import { RepositoryMemoryEvolutionPlanExecutor } from './repository-memory-evolution-plan-executor';
import {
  DenyMemoryEvolutionWriteEligibility,
  ExactScopeMemoryEvolutionWriteEligibility,
} from './memory-evolution-write-eligibility.port';
import { assertMemoryEvolutionRuntimeSafety } from './memory-evolution-runtime-safety';
import type {
  EvolutionMemoryCandidate,
  MemoryPlanExecutionResult,
  RelatedMemoryCandidate,
  ValidatedMemoryDecision,
} from '../domain/memory-evolution';

const scope = { ownerId: 'synthetic-owner', grimorioId: 'synthetic-grimorio' };
const now = new Date('2026-07-22T12:00:00.000Z');
const candidate = (
  overrides: Partial<EvolutionMemoryCandidate> = {},
): EvolutionMemoryCandidate => ({
  id: 'candidate-1',
  ...scope,
  idempotencyKey: 'idempotency-1',
  sourceMessageId: 'message-1',
  promptVersion: 'memory-curator-v1.1.1',
  kind: 'preference',
  status: 'candidate',
  claim: 'Synthetic durable preference.',
  subject: 'user',
  evidence: [
    {
      ...scope,
      conversationId: 'conversation-a',
      messageId: 'message-1',
      role: 'user',
      observedAt: now.toISOString(),
    },
  ],
  explicitness: 'explicit_statement',
  temporalScope: 'durable',
  sensitivity: 'normal',
  validFrom: now,
  version: 1,
  createdAt: now,
  updatedAt: now,
  ...overrides,
});

class RepositoryDouble implements MemoryEvolutionRepository {
  readonly created: EvolutionMemoryCandidate[] = [];
  target: EvolutionMemoryCandidate | null = candidate({ id: 'target-1' });
  correctionResult: 'corrected' | 'already_applied' | 'conflict' | 'not_found' = 'corrected';
  forgetResult: 'forgotten' | 'already_applied' | 'not_found' = 'forgotten';
  createCandidate(value: EvolutionMemoryCandidate): Promise<'created' | 'existing' | 'conflict'> {
    if (this.created.some(({ idempotencyKey }) => idempotencyKey === value.idempotencyKey))
      return Promise.resolve('existing');
    this.created.push(value);
    return Promise.resolve('created');
  }
  findOwnedCandidate(): Promise<EvolutionMemoryCandidate | null> {
    return Promise.resolve(this.target);
  }
  deleteOwnedCandidate(): Promise<'not_found'> {
    return Promise.resolve('not_found');
  }
  applyCorrectionAtomically(): Promise<'corrected' | 'already_applied' | 'conflict' | 'not_found'> {
    return Promise.resolve(this.correctionResult);
  }
  applyExactForgetAtomically(): Promise<'forgotten' | 'already_applied' | 'not_found'> {
    return Promise.resolve(this.forgetResult);
  }
  listEligibleRelatedCandidates(): Promise<{
    readonly items: readonly RelatedMemoryCandidate[];
    readonly poolTruncated: boolean;
  }> {
    return Promise.resolve({ items: [], poolTruncated: false });
  }
}

const execute = (
  executor: RepositoryMemoryEvolutionPlanExecutor,
  decision: ValidatedMemoryDecision,
): Promise<MemoryPlanExecutionResult> =>
  executor.execute({
    ...scope,
    sourceMessageId: 'message-1',
    decision,
    observedAt: now,
  });

describe('memory evolution plan execution', () => {
  it('keeps shadow and default-deny free of writes', async () => {
    const repository = new RepositoryDouble();
    await expect(
      new NoopMemoryEvolutionPlanExecutor().execute({
        ...scope,
        sourceMessageId: 'message-1',
        decision: { type: 'candidate_plan', candidate: candidate() },
        observedAt: now,
      }),
    ).resolves.toEqual({ outcome: 'no_write', reason: 'shadow_mode' });
    await expect(
      execute(
        new RepositoryMemoryEvolutionPlanExecutor(
          repository,
          new DenyMemoryEvolutionWriteEligibility(),
        ),
        { type: 'candidate_plan', candidate: candidate() },
      ),
    ).resolves.toEqual({ outcome: 'no_write', reason: 'write_scope_not_eligible' });
    expect(repository.created).toHaveLength(0);
  });

  it('creates only one eligible normal durable inactive candidate', async () => {
    const repository = new RepositoryDouble();
    const executor = eligibleExecutor(repository);
    const decision = { type: 'candidate_plan' as const, candidate: candidate() };
    await expect(execute(executor, decision)).resolves.toEqual({
      outcome: 'created',
      memoryId: 'candidate-1',
    });
    await expect(execute(executor, decision)).resolves.toEqual({
      outcome: 'already_applied',
      memoryId: 'candidate-1',
    });
    expect(repository.created).toHaveLength(1);
    expect(repository.created[0]?.status).toBe('candidate');
  });

  it.each([
    [candidate({ sensitivity: 'sensitive' }), 'sensitivity_not_normal'],
    [candidate({ sensitivity: 'highly_sensitive' }), 'sensitivity_not_normal'],
    [candidate({ temporalScope: 'bounded' }), 'retention_policy_missing'],
  ])('does not persist an ineligible candidate', async (value, reason) => {
    const repository = new RepositoryDouble();
    await expect(
      execute(eligibleExecutor(repository), { type: 'candidate_plan', candidate: value }),
    ).resolves.toEqual({ outcome: 'not_executable', reason });
    expect(repository.created).toHaveLength(0);
  });

  it('maps correction conflicts and absent targets without writes', async () => {
    const repository = new RepositoryDouble();
    repository.target = null;
    const decision: ValidatedMemoryDecision = {
      type: 'correction_plan',
      targetMemoryId: 'target-1',
      replacement: candidate({ id: 'replacement-1', supersedesMemoryId: 'target-1' }),
    };
    await expect(execute(eligibleExecutor(repository), decision)).resolves.toEqual({
      outcome: 'not_executable',
      reason: 'target_not_found',
    });
    repository.target = candidate({ id: 'target-1' });
    repository.correctionResult = 'conflict';
    await expect(execute(eligibleExecutor(repository), decision)).resolves.toEqual({
      outcome: 'conflict',
      reason: 'target_revision_conflict',
    });
  });

  it('keeps abstention and rejection mutation-free', async () => {
    const repository = new RepositoryDouble();
    const executor = eligibleExecutor(repository);
    await expect(
      execute(executor, { type: 'abstention', reasonCode: 'ambiguous_target' }),
    ).resolves.toEqual({ outcome: 'no_write', reason: 'ambiguous_target' });
    await expect(
      execute(executor, { type: 'rejection', reasonCode: 'invalid_scope' }),
    ).resolves.toEqual({ outcome: 'no_write', reason: 'invalid_scope' });
    expect(repository.created).toHaveLength(0);
  });

  it('uses exact owner and Grimorio eligibility rather than partial IDs', () => {
    const eligibility = new ExactScopeMemoryEvolutionWriteEligibility([scope]);
    expect(eligibility.canWrite(scope)).toBe(true);
    expect(eligibility.canWrite({ ...scope, ownerId: `${scope.ownerId}-suffix` })).toBe(false);
    expect(eligibility.canWrite({ ...scope, grimorioId: `${scope.grimorioId}-suffix` })).toBe(
      false,
    );
  });

  it('blocks candidate_write with the runtime Fake curator outside synthetic tests', () => {
    expect(() =>
      assertMemoryEvolutionRuntimeSafety({
        mode: 'candidate_write',
        curator: 'fake',
        syntheticTest: false,
      }),
    ).toThrow('candidate_write requires a non-fake curator');
    expect(() =>
      assertMemoryEvolutionRuntimeSafety({
        mode: 'candidate_write',
        curator: 'fake',
        syntheticTest: true,
      }),
    ).not.toThrow();
  });
});

function eligibleExecutor(
  repository: MemoryEvolutionRepository,
): RepositoryMemoryEvolutionPlanExecutor {
  return new RepositoryMemoryEvolutionPlanExecutor(
    repository,
    new ExactScopeMemoryEvolutionWriteEligibility([scope]),
  );
}
