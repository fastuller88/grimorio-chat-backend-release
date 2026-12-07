import { createHash } from 'node:crypto';
import {
  LIVING_MEMORY_SCHEMA_VERSION,
  type LivingMemoryAssessment,
  validateLivingMemoryAssessment,
} from '../domain/living-memory';
import type {
  EvolutionMemoryCandidate,
  EvolutionMemoryKind,
  MemoryPlanExecutionResult,
  MemoryScope,
} from '../domain/memory-evolution';
import { LIVING_MEMORY_ASSESSOR_CONTRACT_VERSION } from './living-memory-assessor-request';
import type { MemoryEvolutionRepository } from './memory-evolution-repository.port';
import type { MemoryEvolutionWriteEligibilityPort } from './memory-evolution-write-eligibility.port';

export interface LivingMemoryCandidateWriter {
  write(input: {
    readonly assessment: LivingMemoryAssessment;
    readonly sourceMessageId: string;
    readonly observedAt: Date;
  }): Promise<MemoryPlanExecutionResult>;
}

export class NoopLivingMemoryCandidateWriter implements LivingMemoryCandidateWriter {
  write(): Promise<MemoryPlanExecutionResult> {
    return Promise.resolve({ outcome: 'no_write', reason: 'candidate_write_disabled' });
  }
}

export class RepositoryLivingMemoryCandidateWriter implements LivingMemoryCandidateWriter {
  constructor(
    private readonly repository: MemoryEvolutionRepository,
    private readonly eligibility: MemoryEvolutionWriteEligibilityPort,
  ) {}

  async write(input: {
    readonly assessment: LivingMemoryAssessment;
    readonly sourceMessageId: string;
    readonly observedAt: Date;
  }): Promise<MemoryPlanExecutionResult> {
    const validation = validateLivingMemoryAssessment(input.assessment);
    const candidate = input.assessment.candidate;
    if (!validation.valid || candidate === undefined)
      return { outcome: 'no_write', reason: 'living_memory_assessment_invalid' };
    if (!['candidate', 'observed', 'confirmed'].includes(input.assessment.disposition))
      return { outcome: 'no_write', reason: 'living_memory_disposition_not_persistable' };
    if (candidate.temporalScope !== 'bounded' && candidate.temporalScope !== 'durable')
      return { outcome: 'no_write', reason: 'living_memory_retention_not_persistable' };
    if (candidate.temporalScope === 'bounded' && candidate.expiresAt === undefined)
      return { outcome: 'no_write', reason: 'living_memory_expiration_required' };

    const scope = { ownerId: candidate.ownerId, grimorioId: candidate.grimorioId };
    if (!(await this.eligibility.canWrite(scope)))
      return { outcome: 'no_write', reason: 'write_scope_not_eligible' };

    const persistenceCandidate = toEvolutionCandidate(
      input.assessment,
      input.sourceMessageId,
      input.observedAt,
    );
    if (persistenceCandidate === null)
      return { outcome: 'no_write', reason: 'living_memory_assessment_invalid' };
    const outcome = await this.repository.createCandidate(persistenceCandidate);
    if (outcome === 'created') return { outcome: 'created', memoryId: persistenceCandidate.id };
    if (outcome === 'existing')
      return { outcome: 'already_applied', memoryId: persistenceCandidate.id };
    return { outcome: 'conflict', reason: 'candidate_idempotency_conflict' };
  }
}

export function toEvolutionCandidate(
  assessment: LivingMemoryAssessment,
  sourceMessageId: string,
  observedAt: Date,
): EvolutionMemoryCandidate | null {
  const candidate = assessment.candidate;
  if (
    candidate === undefined ||
    !['candidate', 'observed', 'confirmed'].includes(assessment.disposition) ||
    (candidate.temporalScope !== 'bounded' && candidate.temporalScope !== 'durable') ||
    candidate.sensitivity === 'secret' ||
    (candidate.temporalScope === 'bounded' &&
      (candidate.expiresAt === undefined || Number.isNaN(Date.parse(candidate.expiresAt))))
  )
    return null;
  const scope: MemoryScope = {
    ownerId: candidate.ownerId,
    grimorioId: candidate.grimorioId,
  };
  const activationEligible = candidate.facets.every(
    ({ attribution }) => attribution !== 'assistant_hypothesis',
  );
  const idempotencyKey = createHash('sha256')
    .update(
      canonicalJson({
        contractVersion: LIVING_MEMORY_ASSESSOR_CONTRACT_VERSION,
        scope,
        sourceMessageId,
        candidate,
      }),
    )
    .digest('hex');
  return Object.freeze({
    id: `living-${idempotencyKey.slice(0, 32)}`,
    idempotencyKey,
    sourceMessageId,
    promptVersion: LIVING_MEMORY_ASSESSOR_CONTRACT_VERSION,
    ...scope,
    kind: mapKind(candidate.kind),
    status:
      activationEligible &&
      (assessment.disposition === 'observed' || assessment.disposition === 'confirmed')
        ? ('active' as const)
        : ('candidate' as const),
    claim: candidate.narrative.trim(),
    subject: subjectFor(candidate.kind),
    evidence: candidate.evidence,
    explicitness:
      candidate.authority === 'explicitly_confirmed'
        ? ('explicit_request' as const)
        : ('explicit_statement' as const),
    temporalScope: candidate.temporalScope,
    sensitivity: candidate.sensitivity,
    validFrom: observedAt,
    ...(candidate.expiresAt === undefined ? {} : { expiresAt: new Date(candidate.expiresAt) }),
    version: 1,
    createdAt: observedAt,
    updatedAt: observedAt,
    livingMemory: Object.freeze({
      schemaVersion: LIVING_MEMORY_SCHEMA_VERSION,
      disposition: assessment.disposition as 'candidate' | 'observed' | 'confirmed',
      originalKind: candidate.kind,
      authority: candidate.authority,
      activationEligible,
      salienceSignals: Object.freeze([...candidate.salienceSignals]),
      facets: Object.freeze(
        candidate.facets.map((facet) =>
          Object.freeze({
            kind: facet.kind,
            content: facet.content,
            attribution: facet.attribution,
            evidenceMessageIds: Object.freeze([...facet.evidenceMessageIds]),
          }),
        ),
      ),
    }),
  });
}

export function isLivingMemoryActivationEligible(candidate: EvolutionMemoryCandidate): boolean {
  const sensitivityEligible =
    candidate.sensitivity === 'normal' || candidate.livingMemory !== undefined;
  return (
    candidate.status === 'candidate' &&
    sensitivityEligible &&
    candidate.livingMemory?.activationEligible !== false &&
    candidate.livingMemory?.facets.every(
      ({ attribution }) => attribution !== 'assistant_hypothesis',
    ) !== false
  );
}

function mapKind(
  kind: NonNullable<LivingMemoryAssessment['candidate']>['kind'],
): EvolutionMemoryKind {
  if (kind === 'preference') return 'preference';
  if (kind === 'project') return 'project_state';
  if (kind === 'episode') return 'episode';
  if (kind === 'symbol') return 'symbol';
  return 'personal_fact';
}

function subjectFor(
  kind: NonNullable<LivingMemoryAssessment['candidate']>['kind'],
): 'user' | 'project' | 'shared_symbol' {
  if (kind === 'project') return 'project';
  if (kind === 'symbol') return 'shared_symbol';
  return 'user';
}

function canonicalJson(value: unknown): string {
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    return `{${Object.entries(value)
      .filter(([, item]) => item !== undefined)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, item]) => `${JSON.stringify(key)}:${canonicalJson(item)}`)
      .join(',')}}`;
  }
  return JSON.stringify(value);
}
