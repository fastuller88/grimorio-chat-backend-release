import {
  LIVING_MEMORY_SCHEMA_VERSION,
  type LivingMemoryAssessment,
  type LivingMemoryCandidate,
  type LivingMemoryEvidenceRef,
  type LivingMemoryValidationReason,
  validateLivingMemoryAssessment,
} from '../domain/living-memory';
import {
  LIVING_MEMORY_MICROEPISODE_SCHEMA_VERSION,
  type LivingMemoryAssessorCandidate,
  type LivingMemoryAssessorInput,
  type LivingMemoryAssessorResult,
  type LivingMemoryEvidenceLabel,
} from './living-memory-assessor.port';

export const LIVING_MEMORY_MICROEPISODE_MAXIMUM_TURNS = 12;
export const LIVING_MEMORY_MICROEPISODE_MAXIMUM_ESTIMATED_TOKENS = 1_200;

const MAXIMUM_SOURCE_TURNS = 100;
const MAXIMUM_CONTENT_LENGTH = 10_000;
const MAXIMUM_IDENTIFIER_LENGTH = 128;

export interface LivingMemoryMicroepisodeScope {
  readonly ownerId: string;
  readonly grimorioId: string;
  readonly conversationId: string;
}

export interface LivingMemorySourceTurn extends LivingMemoryEvidenceRef {
  readonly content: string;
}

export interface BuildLivingMemoryMicroepisodeInput {
  readonly scope: LivingMemoryMicroepisodeScope;
  readonly currentMessageId: string;
  readonly turns: readonly LivingMemorySourceTurn[];
}

export type LivingMemoryMicroepisodeBuildFailure =
  | 'invalid_scope'
  | 'invalid_turn'
  | 'duplicate_message_id'
  | 'source_scope_mismatch'
  | 'source_turns_not_chronological'
  | 'current_user_turn_required'
  | 'current_turn_must_be_final'
  | 'current_turn_exceeds_budget';

export type LivingMemoryAssessmentResolutionReason =
  | LivingMemoryValidationReason
  | 'unknown_evidence_label'
  | 'duplicate_evidence_label'
  | 'current_user_evidence_required';

export type LivingMemoryAssessmentResolution =
  | { readonly ok: true; readonly assessment: LivingMemoryAssessment }
  | LivingMemoryResolutionFailure;

type LivingMemoryResolutionFailure = {
  readonly ok: false;
  readonly reasons: readonly LivingMemoryAssessmentResolutionReason[];
};

export type LivingMemoryMicroepisodeBuildResult =
  | { readonly ok: true; readonly microepisode: LivingMemoryMicroepisode }
  | { readonly ok: false; readonly reason: LivingMemoryMicroepisodeBuildFailure };

export class LivingMemoryMicroepisode {
  readonly assessorInput: LivingMemoryAssessorInput;
  readonly estimatedTokens: number;

  readonly #scope: LivingMemoryMicroepisodeScope;
  readonly #currentLabel: LivingMemoryEvidenceLabel;
  readonly #evidenceByLabel: ReadonlyMap<LivingMemoryEvidenceLabel, LivingMemoryEvidenceRef>;

  constructor(input: {
    readonly scope: LivingMemoryMicroepisodeScope;
    readonly currentLabel: LivingMemoryEvidenceLabel;
    readonly assessorInput: LivingMemoryAssessorInput;
    readonly estimatedTokens: number;
    readonly evidenceByLabel: ReadonlyMap<LivingMemoryEvidenceLabel, LivingMemoryEvidenceRef>;
  }) {
    this.#scope = Object.freeze({ ...input.scope });
    this.#currentLabel = input.currentLabel;
    this.assessorInput = input.assessorInput;
    this.estimatedTokens = input.estimatedTokens;
    this.#evidenceByLabel = new Map(input.evidenceByLabel);
    Object.freeze(this);
  }

  resolve(result: LivingMemoryAssessorResult): LivingMemoryAssessmentResolution {
    const candidateResolution =
      result.candidate === undefined ? undefined : this.#resolveCandidate(result.candidate);
    if (candidateResolution !== undefined && !candidateResolution.ok) return candidateResolution;

    const assessment: LivingMemoryAssessment =
      candidateResolution === undefined
        ? {
            disposition: result.disposition,
            reasonCodes: Object.freeze([...result.reasonCodes]),
          }
        : {
            disposition: result.disposition,
            reasonCodes: Object.freeze([...result.reasonCodes]),
            candidate: candidateResolution.candidate,
          };
    const validation = validateLivingMemoryAssessment(assessment);
    return validation.valid
      ? Object.freeze({ ok: true as const, assessment: Object.freeze(assessment) })
      : Object.freeze({
          ok: false as const,
          reasons: Object.freeze([...validation.reasons]),
        });
  }

  #resolveCandidate(
    candidate: LivingMemoryAssessorCandidate,
  ):
    | { readonly ok: true; readonly candidate: LivingMemoryCandidate }
    | LivingMemoryResolutionFailure {
    const labelLists = [
      candidate.evidenceLabels,
      ...candidate.facets.map(({ evidenceLabels }) => evidenceLabels),
    ];
    if (labelLists.some(hasDuplicates)) {
      return failure('duplicate_evidence_label');
    }
    if (labelLists.some((labels) => labels.some((label) => !this.#evidenceByLabel.has(label)))) {
      return failure('unknown_evidence_label');
    }
    if (!candidate.evidenceLabels.includes(this.#currentLabel)) {
      return failure('current_user_evidence_required');
    }

    const resolved: LivingMemoryCandidate = {
      schemaVersion: LIVING_MEMORY_SCHEMA_VERSION,
      ownerId: this.#scope.ownerId,
      grimorioId: this.#scope.grimorioId,
      kind: candidate.kind,
      narrative: candidate.narrative,
      authority: candidate.authority,
      temporalScope: candidate.temporalScope,
      sensitivity: candidate.sensitivity,
      salienceSignals: Object.freeze([...candidate.salienceSignals]),
      evidence: Object.freeze(
        candidate.evidenceLabels.map((label) => this.#evidenceByLabel.get(label)!),
      ),
      facets: Object.freeze(
        candidate.facets.map((facet) =>
          Object.freeze({
            kind: facet.kind,
            content: facet.content,
            attribution: facet.attribution,
            evidenceMessageIds: Object.freeze(
              facet.evidenceLabels.map((label) => this.#evidenceByLabel.get(label)!.messageId),
            ),
          }),
        ),
      ),
      ...(candidate.expiresAt === undefined ? {} : { expiresAt: candidate.expiresAt }),
    };
    return Object.freeze({ ok: true as const, candidate: Object.freeze(resolved) });
  }
}

export function buildLivingMemoryMicroepisode(
  input: BuildLivingMemoryMicroepisodeInput,
): LivingMemoryMicroepisodeBuildResult {
  if (
    !boundedString(input.scope.ownerId, MAXIMUM_IDENTIFIER_LENGTH) ||
    !boundedString(input.scope.grimorioId, MAXIMUM_IDENTIFIER_LENGTH) ||
    !boundedString(input.scope.conversationId, MAXIMUM_IDENTIFIER_LENGTH) ||
    !boundedString(input.currentMessageId, MAXIMUM_IDENTIFIER_LENGTH)
  ) {
    return buildFailure('invalid_scope');
  }
  if (
    input.turns.length < 1 ||
    input.turns.length > MAXIMUM_SOURCE_TURNS ||
    input.turns.some((turn) => !validTurn(turn))
  ) {
    return buildFailure('invalid_turn');
  }
  if (new Set(input.turns.map(({ messageId }) => messageId)).size !== input.turns.length) {
    return buildFailure('duplicate_message_id');
  }
  if (
    input.turns.some(
      (turn) =>
        turn.ownerId !== input.scope.ownerId ||
        turn.grimorioId !== input.scope.grimorioId ||
        turn.conversationId !== input.scope.conversationId,
    )
  ) {
    return buildFailure('source_scope_mismatch');
  }
  if (!isChronological(input.turns)) {
    return buildFailure('source_turns_not_chronological');
  }

  const currentIndex = input.turns.findIndex(
    ({ messageId }) => messageId === input.currentMessageId,
  );
  if (currentIndex < 0 || input.turns[currentIndex]?.role !== 'user') {
    return buildFailure('current_user_turn_required');
  }
  if (currentIndex !== input.turns.length - 1) {
    return buildFailure('current_turn_must_be_final');
  }

  const selected: LivingMemorySourceTurn[] = [];
  let estimatedTokens = 0;
  for (
    let index = input.turns.length - 1;
    index >= 0 && selected.length < LIVING_MEMORY_MICROEPISODE_MAXIMUM_TURNS;
    index -= 1
  ) {
    const turn = input.turns[index]!;
    const turnTokens = estimateTextTokens(turn.content);
    if (estimatedTokens + turnTokens > LIVING_MEMORY_MICROEPISODE_MAXIMUM_ESTIMATED_TOKENS) {
      if (selected.length === 0) return buildFailure('current_turn_exceeds_budget');
      break;
    }
    selected.unshift(turn);
    estimatedTokens += turnTokens;
  }

  const evidenceByLabel = new Map<LivingMemoryEvidenceLabel, LivingMemoryEvidenceRef>();
  const messages = selected.map((turn, index) => {
    const label: LivingMemoryEvidenceLabel = `t${index + 1}`;
    evidenceByLabel.set(
      label,
      Object.freeze({
        ownerId: turn.ownerId,
        grimorioId: turn.grimorioId,
        conversationId: turn.conversationId,
        messageId: turn.messageId,
        role: turn.role,
        observedAt: turn.observedAt,
      }),
    );
    return Object.freeze({
      label,
      role: turn.role,
      content: turn.content,
      observedAt: turn.observedAt,
    });
  });
  const currentLabel: LivingMemoryEvidenceLabel = `t${messages.length}`;
  const assessorInput = Object.freeze({
    schemaVersion: LIVING_MEMORY_MICROEPISODE_SCHEMA_VERSION,
    messages: Object.freeze(messages),
  });
  return Object.freeze({
    ok: true as const,
    microepisode: new LivingMemoryMicroepisode({
      scope: input.scope,
      currentLabel,
      assessorInput,
      estimatedTokens,
      evidenceByLabel,
    }),
  });
}

function validTurn(turn: LivingMemorySourceTurn): boolean {
  return (
    boundedString(turn.ownerId, MAXIMUM_IDENTIFIER_LENGTH) &&
    boundedString(turn.grimorioId, MAXIMUM_IDENTIFIER_LENGTH) &&
    boundedString(turn.conversationId, MAXIMUM_IDENTIFIER_LENGTH) &&
    boundedString(turn.messageId, MAXIMUM_IDENTIFIER_LENGTH) &&
    (turn.role === 'user' || turn.role === 'assistant') &&
    boundedString(turn.content, MAXIMUM_CONTENT_LENGTH) &&
    validDateTime(turn.observedAt)
  );
}

function isChronological(turns: readonly LivingMemorySourceTurn[]): boolean {
  return turns.every(
    (turn, index) =>
      index === 0 || Date.parse(turn.observedAt) >= Date.parse(turns[index - 1]!.observedAt),
  );
}

function estimateTextTokens(content: string): number {
  return Math.max(1, Math.ceil(content.length / 4));
}

function hasDuplicates(labels: readonly LivingMemoryEvidenceLabel[]): boolean {
  return new Set(labels).size !== labels.length;
}

function boundedString(value: unknown, maximum: number): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= maximum;
}

function validDateTime(value: unknown): value is string {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

function buildFailure(
  reason: LivingMemoryMicroepisodeBuildFailure,
): LivingMemoryMicroepisodeBuildResult {
  return Object.freeze({ ok: false as const, reason });
}

function failure(reason: LivingMemoryAssessmentResolutionReason): LivingMemoryResolutionFailure {
  return Object.freeze({
    ok: false as const,
    reasons: Object.freeze([reason]),
  });
}
