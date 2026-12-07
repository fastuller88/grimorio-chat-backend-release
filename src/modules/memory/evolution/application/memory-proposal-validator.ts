import { MEMORY_CURATOR_PROMPT_VERSION } from './memory-curator-request';
import type {
  EvolutionMemoryCandidate,
  MemoryEpisodeInput,
  MemoryCuratorResult,
  MemoryProposal,
  RelatedMemoryCandidate,
  ValidatedMemoryDecision,
} from '../domain/memory-evolution';

export function validateMemoryCuratorResult(result: MemoryCuratorResult): string | null {
  if (!['completed', 'refused', 'truncated', 'invalid'].includes(result.outcome))
    return 'invalid_curator_outcome';
  if (result.abstentionReason !== undefined && !boundedString(result.abstentionReason, 128))
    return 'invalid_abstention_reason';
  if (result.proposals.length > 3) return 'invalid_proposal_count';
  for (const proposal of result.proposals) {
    const failure = validateProposalAdmissibility(proposal);
    if (failure !== null) return failure;
  }
  return null;
}

export function validateMemoryProposal(
  proposal: MemoryProposal,
  episode: MemoryEpisodeInput,
  now: Date,
  idempotencyKey: string,
): ValidatedMemoryDecision {
  const admissibilityFailure = validateProposalAdmissibility(proposal);
  if (admissibilityFailure !== null) return reject(admissibilityFailure);
  if (proposal.scope.ownerId !== episode.scope.ownerId) return reject('owner_scope_mismatch');
  if (proposal.scope.grimorioId !== episode.scope.grimorioId)
    return reject('grimorio_scope_mismatch');
  if (episode.relatedCandidates.length > 3) return reject('too_many_related_candidates');
  if (episode.relatedCandidates.some((candidate) => !sameScope(candidate, episode)))
    return reject('related_candidate_scope_mismatch');
  if (proposal.explicitness === 'inferred') return reject('inferred_not_persistable');
  if (proposal.sensitivity === 'secret') return reject('secret_rejected');
  const evidenceFailure = validateEvidence(proposal, episode);
  if (evidenceFailure !== null) return evidenceFailure;

  const related = resolveRelated(proposal, episode);
  if (related.type === 'rejection') return related;

  if (proposal.action === 'forget_existing') {
    if (related.items.length !== 1) return abstain('ambiguous_forget_requires_clarification');
    const target = related.items[0];
    if (target === undefined) return abstain('ambiguous_forget_requires_clarification');
    return { type: 'exact_forget_plan', targetMemoryId: target.id };
  }
  if (proposal.action === 'ignore' || proposal.action === 'observe')
    return abstain(proposal.rationaleCode || 'curator_abstained');
  if (proposal.action !== 'create_candidate' && proposal.action !== 'correct_existing')
    return reject('unsupported_action');

  const candidate = buildCandidate(proposal, episode, now, idempotencyKey);
  if (candidate.type !== 'candidate') return candidate.decision;

  if (proposal.kind === 'symbol') {
    if (proposal.subject !== 'shared_symbol') return reject('symbol_subject_invalid');
    const priorSymbol = related.items.some(
      (item) => item.kind === 'symbol' && item.independentOccurrenceCount >= 2,
    );
    const independentEvidence = new Set(proposal.evidence.map((item) => item.messageId)).size >= 2;
    if (!priorSymbol && !independentEvidence)
      return reject('symbol_requires_recurrence_or_prior_candidate');
  }

  if (proposal.action === 'correct_existing') {
    if (related.items.length !== 1) return abstain('correction_requires_exact_target');
    const target = related.items[0];
    if (target === undefined) return abstain('correction_requires_exact_target');
    return {
      type: 'correction_plan',
      targetMemoryId: target.id,
      replacement: { ...candidate.value, supersedesMemoryId: target.id },
    };
  }
  if (proposal.relatedMemoryIds.length > 0 && proposal.kind !== 'symbol')
    return reject('create_candidate_has_related_targets');
  return { type: 'candidate_plan', candidate: candidate.value };
}

function validateProposalAdmissibility(proposal: MemoryProposal): string | null {
  if (!boundedString(proposal.proposalId, 128)) return 'invalid_proposal_id';
  if (
    !boundedString(proposal.scope?.ownerId, 128) ||
    !boundedString(proposal.scope?.grimorioId, 128)
  )
    return 'invalid_proposal_scope';
  if (!boundedString(proposal.rationaleCode, 128)) return 'invalid_rationale_code';
  if (
    !['ignore', 'observe', 'create_candidate', 'correct_existing', 'forget_existing'].includes(
      proposal.action,
    ) ||
    (proposal.kind !== undefined &&
      ![
        'personal_fact',
        'preference',
        'conversation_convention',
        'project_state',
        'episode',
        'symbol',
      ].includes(proposal.kind)) ||
    (proposal.subject !== undefined &&
      !['user', 'project', 'conversation', 'shared_symbol'].includes(proposal.subject)) ||
    !['explicit_request', 'explicit_statement', 'repeated', 'inferred'].includes(
      proposal.explicitness,
    ) ||
    !['low', 'medium', 'high'].includes(proposal.futureUtility) ||
    !['transient', 'bounded', 'durable', 'unknown'].includes(proposal.temporalScope) ||
    !['normal', 'sensitive', 'highly_sensitive', 'secret'].includes(proposal.sensitivity)
  )
    return 'invalid_proposal_enum';
  if (proposal.claim !== undefined && !boundedString(proposal.claim, 1_000))
    return 'invalid_atomic_claim';
  if (proposal.evidence.length < 1 || proposal.evidence.length > 8) return 'invalid_evidence_count';
  if (
    proposal.evidence.some(
      (item) =>
        !boundedString(item.ownerId, 128) ||
        !boundedString(item.grimorioId, 128) ||
        !boundedString(item.conversationId, 128) ||
        !boundedString(item.messageId, 128) ||
        !['user', 'assistant'].includes(item.role) ||
        !validDateTime(item.observedAt),
    )
  )
    return 'invalid_evidence_reference';
  if (proposal.relatedMemoryIds.length > 3) return 'invalid_related_memory_count';
  if (proposal.relatedMemoryIds.some((id) => !boundedString(id, 128)))
    return 'invalid_related_memory_id';
  if (new Set(proposal.relatedMemoryIds).size !== proposal.relatedMemoryIds.length)
    return 'duplicate_related_memory_id';
  return null;
}

function boundedString(value: unknown, maximum: number): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= maximum;
}

function validDateTime(value: unknown): boolean {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

function validateEvidence(
  proposal: MemoryProposal,
  episode: MemoryEpisodeInput,
): ValidatedMemoryDecision | null {
  const episodeIds = new Set(episode.evidence.map((item) => item.messageId));
  if (
    proposal.evidence.length === 0 ||
    proposal.evidence.some(
      (item) =>
        !episodeIds.has(item.messageId) ||
        item.ownerId !== episode.scope.ownerId ||
        item.grimorioId !== episode.scope.grimorioId,
    )
  )
    return reject('evidence_outside_episode');
  if (!proposal.evidence.some((item) => item.role === 'user'))
    return reject('user_evidence_required');
  return null;
}

function resolveRelated(
  proposal: MemoryProposal,
  episode: MemoryEpisodeInput,
):
  | { readonly type: 'resolved'; readonly items: readonly RelatedMemoryCandidate[] }
  | { readonly type: 'rejection'; readonly reasonCode: string } {
  if (new Set(proposal.relatedMemoryIds).size !== proposal.relatedMemoryIds.length)
    return relatedRejection('duplicate_related_memory_id');
  const byId = new Map(episode.relatedCandidates.map((item) => [item.id, item]));
  const items: RelatedMemoryCandidate[] = [];
  for (const id of proposal.relatedMemoryIds) {
    const item = byId.get(id);
    if (item === undefined) return relatedRejection('related_memory_not_in_episode');
    items.push(item);
  }
  return { type: 'resolved', items };
}

function buildCandidate(
  proposal: MemoryProposal,
  episode: MemoryEpisodeInput,
  now: Date,
  idempotencyKey: string,
):
  | { readonly type: 'candidate'; readonly value: EvolutionMemoryCandidate }
  | { readonly type: 'decision'; readonly decision: ValidatedMemoryDecision } {
  if (
    proposal.kind === undefined ||
    proposal.claim === undefined ||
    proposal.claim.trim().length === 0 ||
    proposal.claim.length > 1_000
  )
    return { type: 'decision', decision: reject('invalid_atomic_claim') };
  if (proposal.explicitness === 'inferred')
    return { type: 'decision', decision: reject('inferred_not_persistable') };
  if (proposal.sensitivity === 'secret')
    return { type: 'decision', decision: reject('secret_rejected') };
  if (proposal.temporalScope !== 'bounded' && proposal.temporalScope !== 'durable')
    return { type: 'decision', decision: reject('invalid_temporal_scope') };
  const current = episode.messages.at(-1);
  if (current === undefined)
    return { type: 'decision', decision: reject('missing_current_message') };
  return {
    type: 'candidate',
    value: {
      id: proposal.proposalId,
      idempotencyKey,
      sourceMessageId: current.id,
      promptVersion: MEMORY_CURATOR_PROMPT_VERSION,
      ...proposal.scope,
      kind: proposal.kind,
      status: 'candidate',
      claim: proposal.claim.trim(),
      subject: proposal.subject ?? 'user',
      evidence: proposal.evidence,
      explicitness: proposal.explicitness,
      temporalScope: proposal.temporalScope,
      sensitivity: proposal.sensitivity,
      validFrom: now,
      version: 1,
      createdAt: now,
      updatedAt: now,
    },
  };
}

function sameScope(candidate: RelatedMemoryCandidate, episode: MemoryEpisodeInput): boolean {
  return (
    candidate.ownerId === episode.scope.ownerId && candidate.grimorioId === episode.scope.grimorioId
  );
}
function reject(reasonCode: string): ValidatedMemoryDecision {
  return { type: 'rejection', reasonCode };
}
function abstain(reasonCode: string): ValidatedMemoryDecision {
  return { type: 'abstention', reasonCode };
}
function relatedRejection(reasonCode: string): {
  readonly type: 'rejection';
  readonly reasonCode: string;
} {
  return { type: 'rejection', reasonCode };
}
