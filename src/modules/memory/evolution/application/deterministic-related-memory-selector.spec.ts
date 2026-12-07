import { DeterministicRelatedMemorySelector } from './deterministic-related-memory-selector';
import type { MemoryEvolutionRepository } from './memory-evolution-repository.port';
import type {
  EvolutionMemoryCandidate,
  RelatedMemoryCandidate,
  RelatedMemorySelectionInput,
} from '../domain/memory-evolution';

class SelectionRepository implements MemoryEvolutionRepository {
  constructor(
    readonly items: readonly RelatedMemoryCandidate[],
    readonly failure = false,
    readonly poolTruncated = false,
  ) {}
  createCandidate(): Promise<'created'> {
    return Promise.resolve('created');
  }
  findOwnedCandidate(): Promise<EvolutionMemoryCandidate | null> {
    return Promise.resolve(null);
  }
  deleteOwnedCandidate(): Promise<'not_found'> {
    return Promise.resolve('not_found');
  }
  applyCorrectionAtomically(): Promise<'not_found'> {
    return Promise.resolve('not_found');
  }
  applyExactForgetAtomically(): Promise<'not_found'> {
    return Promise.resolve('not_found');
  }
  listEligibleRelatedCandidates(): Promise<{
    readonly items: readonly RelatedMemoryCandidate[];
    readonly poolTruncated: boolean;
  }> {
    return this.failure
      ? Promise.reject(new Error('synthetic failure'))
      : Promise.resolve({ items: this.items, poolTruncated: this.poolTruncated });
  }
}

const scope = { ownerId: 'synthetic-owner', grimorioId: 'synthetic-grimorio' };
const input = (
  overrides: Partial<RelatedMemorySelectionInput> = {},
): RelatedMemorySelectionInput => ({
  scope,
  currentMessageId: 'message-current',
  currentText: 'En realidad, ahora prefiero respuestas detalladas.',
  actionHint: 'correct',
  kindHints: ['preference'],
  now: '2026-07-22T12:00:00.000Z',
  ...overrides,
});
const candidate = (
  id: string,
  overrides: Partial<RelatedMemoryCandidate> = {},
): RelatedMemoryCandidate => ({
  id,
  ...scope,
  kind: 'preference',
  status: 'candidate',
  claim: 'Prefiere respuestas detalladas.',
  temporalScope: 'durable',
  evidenceMessageIds: [`evidence-${id}`],
  firstObservedAt: '2026-07-20T12:00:00.000Z',
  lastObservedAt: '2026-07-21T12:00:00.000Z',
  independentOccurrenceCount: 1,
  ...overrides,
});
const select = (
  items: readonly RelatedMemoryCandidate[],
  selectionInput = input(),
): ReturnType<DeterministicRelatedMemorySelector['select']> =>
  new DeterministicRelatedMemorySelector(new SelectionRepository(items)).select(selectionInput);

describe('DeterministicRelatedMemorySelector', () => {
  it('selects a clear correction among many and limits output to three', async () => {
    const items = [
      candidate('clear'),
      ...Array.from({ length: 5 }, (_, index) =>
        candidate(`other-${index}`, { claim: `Prefiere un formato distinto ${index}.` }),
      ),
    ];
    const result = await select(items);
    expect(result.items[0]?.id).toBe('clear');
    expect(result.items.length).toBeLessThanOrEqual(3);
  });

  it('returns ambiguous for more than three unrelated preferences', async () => {
    const items = Array.from({ length: 4 }, (_, index) =>
      candidate(`preference-${index}`, { claim: `Preferencia sintética ${index}.` }),
    );
    const result = await select(items);
    expect(result).toMatchObject({
      outcome: 'ambiguous',
      reasonCode: 'multiple_candidates_without_distinctive_relation',
    });
    expect(result.items).toHaveLength(3);
  });

  it('keeps broad forgetting ambiguous without choosing one arbitrary target', async () => {
    const result = await select(
      [candidate('exact-memory'), candidate('other-memory', { kind: 'personal_fact' })],
      input({ currentText: 'Olvida todo.', actionHint: 'forget', kindHints: [] }),
    );
    expect(result.outcome).toBe('ambiguous');
    expect(result.items.map(({ id }) => id)).toEqual(['exact-memory', 'other-memory']);
  });

  it('selects an exact duplicate during creation', async () => {
    const result = await select(
      [candidate('duplicate', { claim: 'Prefiero respuestas breves.' })],
      input({ currentText: 'Prefiero respuestas breves.', actionHint: 'create' }),
    );
    expect(result).toMatchObject({ outcome: 'selected', items: [{ id: 'duplicate' }] });
  });

  it('excludes a same-word non-symbol and a foreign symbol', async () => {
    const result = await select(
      [
        candidate('personal-window', { kind: 'personal_fact', claim: 'La ventana está abierta.' }),
        candidate('foreign-symbol', {
          ownerId: 'foreign-owner',
          kind: 'symbol',
          claim: 'La ventana significa cambio.',
        }),
        candidate('owned-symbol', { kind: 'symbol', claim: 'La ventana significa cambio.' }),
      ],
      input({
        currentText: 'La ventana es nuestro símbolo.',
        actionHint: 'symbol_recurrence',
        kindHints: ['symbol'],
      }),
    );
    expect(result.items.map(({ id }) => id)).toEqual(['owned-symbol']);
    expect(result.excluded).toEqual(
      expect.arrayContaining([
        { id: 'foreign-symbol', reasonCode: 'selector_scope_mismatch' },
        { id: 'personal-window', reasonCode: 'no_relation' },
      ]),
    );
  });

  it('marks project candidates without an anchor as ambiguous', async () => {
    const result = await select(
      [
        candidate('project-a', { kind: 'project_state', claim: 'Entrega alfa en mayo.' }),
        candidate('project-b', { kind: 'project_state', claim: 'Entrega beta en junio.' }),
      ],
      input({
        currentText: 'Actualiza el proyecto.',
        actionHint: 'project_update',
        kindHints: ['project_state'],
      }),
    );
    expect(result.outcome).toBe('ambiguous');
  });

  it('orders ties by lastObservedAt descending and ID ascending deterministically', async () => {
    const items = [
      candidate('b', { claim: 'Otra preferencia.' }),
      candidate('a', { claim: 'Otra preferencia.' }),
      candidate('newer', {
        claim: 'Otra preferencia.',
        lastObservedAt: '2026-07-22T10:00:00.000Z',
      }),
    ];
    const selectionInput = input({ currentText: 'Corrige mi preferencia.', actionHint: 'correct' });
    const first = await select(items, selectionInput);
    const second = await select(items, selectionInput);
    expect(first.items.map(({ id }) => id)).toEqual(['newer', 'a', 'b']);
    expect(second).toEqual(first);
  });

  it('fails open without exposing repository error content', async () => {
    const selector = new DeterministicRelatedMemorySelector(new SelectionRepository([], true));
    await expect(selector.select(input())).resolves.toEqual({
      items: [],
      outcome: 'failed_open',
      reasonCode: 'related_candidate_repository_failed',
      consideredCount: 0,
      excludedCount: 0,
      consideredIds: [],
      excluded: [],
      poolTruncated: false,
    });
  });

  it.each(['todo', 'toda', 'todos', 'todas', 'everything', 'all'])(
    'keeps broad forgetting ambiguous with one visible candidate: %s',
    async (quantifier) => {
      const result = await select(
        [candidate('only-memory')],
        input({ currentText: `Olvida ${quantifier}.`, actionHint: 'forget', kindHints: [] }),
      );
      expect(result.outcome).toBe('ambiguous');
    },
  );

  it.each(['Olvida eso.', 'Borra aquello.', 'Forget that.'])(
    'does not resolve a vague reference as an exact target: %s',
    async (currentText) => {
      const result = await select(
        [candidate('only-memory')],
        input({ currentText, actionHint: 'forget', kindHints: [] }),
      );
      expect(result).toMatchObject({ outcome: 'ambiguous' });
      expect(result.reasonCode).not.toBe('exact_memory_id');
    },
  );

  it('declares a truncated pool ambiguous without a strong match', async () => {
    const selector = new DeterministicRelatedMemorySelector(
      new SelectionRepository([candidate('weak')], false, true),
    );
    await expect(
      selector.select(input({ currentText: 'Corrige mi preferencia.', actionHint: 'correct' })),
    ).resolves.toMatchObject({
      outcome: 'ambiguous',
      reasonCode: 'eligible_pool_truncated_without_strong_match',
      poolTruncated: true,
    });
  });
});
