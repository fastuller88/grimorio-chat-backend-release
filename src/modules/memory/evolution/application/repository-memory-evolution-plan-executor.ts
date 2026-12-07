import type { MemoryEvolutionRepository } from './memory-evolution-repository.port';
import type { MemoryEvolutionPlanExecutorPort } from './memory-evolution-plan-executor.port';
import type { MemoryEvolutionWriteEligibilityPort } from './memory-evolution-write-eligibility.port';
import type {
  EvolutionMemoryCandidate,
  MemoryPlanExecutionResult,
  MemoryScope,
  ValidatedMemoryDecision,
} from '../domain/memory-evolution';

export class RepositoryMemoryEvolutionPlanExecutor implements MemoryEvolutionPlanExecutorPort {
  constructor(
    private readonly repository: MemoryEvolutionRepository,
    private readonly eligibility: MemoryEvolutionWriteEligibilityPort,
  ) {}

  async execute(input: {
    readonly ownerId: string;
    readonly grimorioId: string;
    readonly sourceMessageId: string;
    readonly decision: ValidatedMemoryDecision;
    readonly observedAt: Date;
  }): Promise<MemoryPlanExecutionResult> {
    if (input.decision.type === 'abstention' || input.decision.type === 'rejection')
      return { outcome: 'no_write', reason: input.decision.reasonCode };
    const scope = { ownerId: input.ownerId, grimorioId: input.grimorioId };
    if (!(await this.eligibility.canWrite(scope)))
      return { outcome: 'no_write', reason: 'write_scope_not_eligible' };

    if (input.decision.type === 'candidate_plan')
      return this.create(input.decision.candidate, scope, input.sourceMessageId);
    if (input.decision.type === 'correction_plan') {
      if (input.decision.replacement.supersedesMemoryId !== input.decision.targetMemoryId)
        return { outcome: 'not_executable', reason: 'replacement_target_mismatch' };
      const eligibilityFailure = executableCandidateFailure(
        input.decision.replacement,
        scope,
        input.sourceMessageId,
      );
      if (eligibilityFailure !== null)
        return { outcome: 'not_executable', reason: eligibilityFailure };
      const target = await this.repository.findOwnedCandidate(input.decision.targetMemoryId, scope);
      if (target === null) return { outcome: 'not_executable', reason: 'target_not_found' };
      const result = await this.repository.applyCorrectionAtomically(
        input.decision.targetMemoryId,
        target.version,
        input.decision.replacement,
        input.observedAt,
      );
      if (result === 'corrected')
        return {
          outcome: 'corrected',
          supersededMemoryId: input.decision.targetMemoryId,
          replacementMemoryId: input.decision.replacement.id,
        };
      if (result === 'already_applied')
        return { outcome: 'already_applied', memoryId: input.decision.replacement.id };
      if (result === 'conflict') return { outcome: 'conflict', reason: 'target_revision_conflict' };
      return { outcome: 'not_executable', reason: 'target_not_executable' };
    }
    const result = await this.repository.applyExactForgetAtomically(
      input.decision.targetMemoryId,
      scope,
      input.observedAt,
    );
    if (result === 'forgotten')
      return { outcome: 'forgotten', memoryId: input.decision.targetMemoryId };
    if (result === 'already_applied')
      return { outcome: 'already_applied', memoryId: input.decision.targetMemoryId };
    return { outcome: 'not_executable', reason: 'target_not_executable' };
  }

  private async create(
    candidate: EvolutionMemoryCandidate,
    scope: MemoryScope,
    sourceMessageId: string,
  ): Promise<MemoryPlanExecutionResult> {
    const eligibilityFailure = executableCandidateFailure(candidate, scope, sourceMessageId);
    if (eligibilityFailure !== null)
      return { outcome: 'not_executable', reason: eligibilityFailure };
    const result = await this.repository.createCandidate(candidate);
    if (result === 'created') return { outcome: 'created', memoryId: candidate.id };
    if (result === 'existing') return { outcome: 'already_applied', memoryId: candidate.id };
    return { outcome: 'conflict', reason: 'candidate_idempotency_conflict' };
  }
}

function executableCandidateFailure(
  candidate: EvolutionMemoryCandidate,
  scope: MemoryScope,
  sourceMessageId: string,
): string | null {
  if (candidate.ownerId !== scope.ownerId || candidate.grimorioId !== scope.grimorioId)
    return 'candidate_scope_mismatch';
  if (candidate.status !== 'candidate') return 'candidate_status_invalid';
  if (candidate.sourceMessageId !== sourceMessageId) return 'source_message_mismatch';
  if (candidate.sensitivity !== 'normal') return 'sensitivity_not_normal';
  if (candidate.temporalScope === 'bounded' && candidate.expiresAt === undefined)
    return 'retention_policy_missing';
  if (candidate.temporalScope !== 'durable' && candidate.temporalScope !== 'bounded')
    return 'temporal_scope_not_executable';
  if (candidate.claim.trim().length === 0 || candidate.evidence.length === 0)
    return 'candidate_content_invalid';
  return null;
}
