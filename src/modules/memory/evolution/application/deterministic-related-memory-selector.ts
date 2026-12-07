import type { MemoryEvolutionRepository } from './memory-evolution-repository.port';
import type { RelatedMemorySelectorPort } from './related-memory-selector.port';
import type {
  RelatedMemoryCandidate,
  RelatedMemorySelectionInput,
  RelatedMemorySelectionResult,
} from '../domain/memory-evolution';

type RelationLevel =
  | 'exact_memory_id'
  | 'exact_normalized_claim'
  | 'matching_kind_and_distinctive_overlap'
  | 'matching_symbol_anchor'
  | 'matching_project_anchor'
  | 'kind_only_ambiguous'
  | 'no_relation';

const relationOrder: Record<RelationLevel, number> = {
  exact_memory_id: 0,
  exact_normalized_claim: 1,
  matching_symbol_anchor: 2,
  matching_project_anchor: 3,
  matching_kind_and_distinctive_overlap: 4,
  kind_only_ambiguous: 5,
  no_relation: 6,
};
const commonTokens = new Set([
  'a',
  'al',
  'and',
  'de',
  'del',
  'el',
  'en',
  'es',
  'esta',
  'este',
  'la',
  'las',
  'lo',
  'los',
  'mi',
  'para',
  'por',
  'preferencia',
  'preferencias',
  'preference',
  'preferences',
  'que',
  'corrige',
  'correction',
  'sintetica',
  'sintética',
  'synthetic',
  'the',
  'to',
  'un',
  'una',
  'y',
  'yo',
  'user',
  'usuario',
]);

export class DeterministicRelatedMemorySelector implements RelatedMemorySelectorPort {
  constructor(
    private readonly repository: MemoryEvolutionRepository,
    private readonly maximumConsidered = 20,
  ) {}

  async select(input: RelatedMemorySelectionInput): Promise<RelatedMemorySelectionResult> {
    try {
      const pool = await this.repository.listEligibleRelatedCandidates(
        input.scope,
        new Date(input.now),
        this.maximumConsidered,
      );
      const candidates = pool.items;
      const excluded: { id: string; reasonCode: string }[] = [];
      const inScope = candidates.filter((candidate) => {
        const valid =
          candidate.ownerId === input.scope.ownerId &&
          candidate.grimorioId === input.scope.grimorioId;
        if (!valid) excluded.push({ id: candidate.id, reasonCode: 'selector_scope_mismatch' });
        return valid;
      });
      const ranked = inScope
        .map((candidate) => ({ candidate, level: relation(input, candidate) }))
        .filter(({ candidate, level }) => {
          if (level !== 'no_relation') return true;
          excluded.push({ id: candidate.id, reasonCode: 'no_relation' });
          return false;
        })
        .sort(compareRanked);
      const weakBest = ranked[0]?.level === 'kind_only_ambiguous' || ranked.length === 0;
      const ambiguous = isAmbiguous(input, ranked) || (pool.poolTruncated && weakBest);
      const items = ranked.slice(0, 3).map(({ candidate }) => candidate);
      return {
        items,
        outcome: ambiguous ? 'ambiguous' : items.length > 0 ? 'selected' : 'none',
        reasonCode: ambiguous
          ? pool.poolTruncated && weakBest
            ? 'eligible_pool_truncated_without_strong_match'
            : 'multiple_candidates_without_distinctive_relation'
          : items.length > 0
            ? (ranked[0]?.level ?? 'selected')
            : 'no_related_candidate',
        consideredCount: candidates.length,
        excludedCount: excluded.length,
        consideredIds: candidates.map(({ id }) => id),
        excluded,
        poolTruncated: pool.poolTruncated,
      };
    } catch {
      return {
        items: [],
        outcome: 'failed_open',
        reasonCode: 'related_candidate_repository_failed',
        consideredCount: 0,
        excludedCount: 0,
        consideredIds: [],
        excluded: [],
        poolTruncated: false,
      };
    }
  }
}

function relation(
  input: RelatedMemorySelectionInput,
  candidate: RelatedMemoryCandidate,
): RelationLevel {
  const text = normalize(input.currentText);
  const claim = normalize(candidate.claim);
  if (mentionsExactId(text, candidate.id)) return 'exact_memory_id';
  if (text === claim || text.includes(claim)) return 'exact_normalized_claim';
  if (input.actionHint === 'symbol_recurrence')
    return candidate.kind === 'symbol' && overlap(text, claim) > 0
      ? 'matching_symbol_anchor'
      : 'no_relation';
  if (input.actionHint === 'project_update')
    return candidate.kind === 'project_state' && overlap(text, claim) > 0
      ? 'matching_project_anchor'
      : candidate.kind === 'project_state'
        ? 'kind_only_ambiguous'
        : 'no_relation';
  if (input.kindHints.length > 0 && !input.kindHints.includes(candidate.kind)) return 'no_relation';
  if (overlap(text, claim) > 0) return 'matching_kind_and_distinctive_overlap';
  if (input.actionHint === 'correct' || input.actionHint === 'forget') return 'kind_only_ambiguous';
  return 'no_relation';
}

function isAmbiguous(
  input: RelatedMemorySelectionInput,
  ranked: readonly { candidate: RelatedMemoryCandidate; level: RelationLevel }[],
): boolean {
  if (ranked.length === 0) return false;
  if (
    input.actionHint === 'forget' &&
    /\b(todo|toda|todos|todas|all|everything)\b/iu.test(input.currentText)
  )
    return true;
  if (
    input.actionHint === 'forget' &&
    /\b(?:olvida|borra)\s+(?:eso|aquello)|\bforget\s+that\b/iu.test(input.currentText)
  )
    return true;
  const best = ranked[0]?.level;
  return best === 'kind_only_ambiguous' && ranked.filter(({ level }) => level === best).length > 1;
}

function compareRanked(
  left: { candidate: RelatedMemoryCandidate; level: RelationLevel },
  right: { candidate: RelatedMemoryCandidate; level: RelationLevel },
): number {
  return (
    relationOrder[left.level] - relationOrder[right.level] ||
    (right.candidate.lastObservedAt ?? '').localeCompare(left.candidate.lastObservedAt ?? '') ||
    left.candidate.id.localeCompare(right.candidate.id)
  );
}
function normalize(value: string): string {
  return value
    .normalize('NFKC')
    .toLocaleLowerCase('und')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/gu, ' ');
}
function tokens(value: string): string[] {
  return normalize(value)
    .split(' ')
    .filter((token) => token !== '' && !commonTokens.has(token));
}
function overlap(left: string, right: string): number {
  const rightTokens = new Set(tokens(right));
  return new Set(tokens(left).filter((token) => rightTokens.has(token))).size;
}
function mentionsExactId(normalizedText: string, id: string): boolean {
  const normalizedId = normalize(id);
  return (
    normalizedId.length >= 4 &&
    (` ${normalizedText} `.includes(` ${normalizedId} `) || normalizedText === normalizedId)
  );
}
