import { createHash } from 'node:crypto';

import type { OwnedConversationHistoryReader } from '../../conversations/application/owned-conversation-history-reader';
import type { AssistantResponseCompletionObserver } from '../../conversations/application/assistant-response-completion-observer.port';
import type { GrimorioScopeResolverPort } from '../../conversations/application/grimorio-scope-resolver.port';
import type { AssistantResponse } from '../../conversations/domain/assistant-response';
import type { OrganicLineageObserverPort } from '../../inference/application/lineage/organic-lineage-observer.port';
import type { OrganicLineageStorePort } from '../../inference/application/lineage/organic-lineage-laboratory.store';

const OBSERVATION_MAX_TURNS = 3;
const OBSERVATION_MAX_CHARACTERS = 8_000;
const OBSERVATION_MAX_CHARACTERS_PER_TURN = 3_000;

export class ObserveCompletedOrganicLineageUseCase implements AssistantResponseCompletionObserver {
  constructor(
    private readonly scopes: GrimorioScopeResolverPort,
    private readonly history: OwnedConversationHistoryReader,
    private readonly observer: OrganicLineageObserverPort,
    private readonly store: OrganicLineageStorePort,
  ) {}

  async execute(response: AssistantResponse): Promise<void> {
    if (
      response.status !== 'completed' ||
      response.finishedAt === null ||
      response.inferenceSelection?.mode !== 'openai' ||
      response.inferenceSelection.contextPolicy !== 'sabio-ostar-context-v1'
    ) {
      return;
    }
    const scope = await this.scopes.resolveOwnedConversationScope({
      ownerId: response.ownerId,
      conversationId: response.conversationId,
    });
    if (scope === null) return;
    const history = await this.history.readOwnedConversationHistory(
      response.conversationId,
      response.ownerId,
      { asOf: response.finishedAt },
    );
    if (history === null) return;
    const turns = boundedReceptionTurns(history);
    const observation = {
      ownerId: response.ownerId,
      relationshipId: scope.grimorioId,
      responseId: response.id,
      observedAt: response.finishedAt.toISOString(),
    };
    if (!(await this.store.claimObservation(observation))) {
      return;
    }
    if (turns.length === 0) {
      await this.store.recordObservation({ ...observation, outcome: 'no_signal' });
      return;
    }
    const snapshot = await this.store.list(response.ownerId, scope.grimorioId);
    const decision = await this.observer.observe({ turns, dispositions: snapshot.dispositions });
    const completeDecision =
      decision.kind !== 'no_signal' &&
      decision.dispositionKey !== null &&
      decision.context !== null &&
      hasReceptionEvidence(turns, decision.evidenceLabels) &&
      ((decision.kind !== 'reinforcement' && decision.kind !== 'refinement') ||
        decision.orientation !== null);
    if (completeDecision) {
      await this.store.evolve({
        id: response.id,
        ownerId: response.ownerId,
        relationshipId: scope.grimorioId,
        dispositionKey: decision.dispositionKey,
        episodeId: response.conversationId,
        kind: decision.kind,
        authority: decision.kind === 'contradiction' ? 'explicit' : 'behavioral',
        context: decision.context,
        ...(decision.orientation === null ? {} : { orientation: decision.orientation }),
        evidenceHash: hashEvidence(turns, decision.evidenceLabels),
        occurredAt: response.finishedAt.toISOString(),
      });
    }
    await this.store.recordObservation({
      ...observation,
      outcome: completeDecision ? decision.kind : 'no_signal',
    });
  }

  observeCompleted(response: AssistantResponse): Promise<void> {
    return this.execute(response);
  }
}

function boundedReceptionTurns(
  history: readonly { role: 'user' | 'assistant'; content: string }[],
): readonly { label: string; role: 'user' | 'assistant'; content: string }[] {
  const withoutCurrentResponse =
    history.at(-1)?.role === 'assistant' ? history.slice(0, -1) : history;
  const receptionIndex = withoutCurrentResponse.findLastIndex(({ role }) => role === 'user');
  if (receptionIndex < 1) return Object.freeze([]);
  const contributionIndex = withoutCurrentResponse
    .slice(0, receptionIndex)
    .findLastIndex(({ role }) => role === 'assistant');
  if (contributionIndex < 0) return Object.freeze([]);
  const promptIndex = withoutCurrentResponse
    .slice(0, contributionIndex)
    .findLastIndex(({ role }) => role === 'user');
  const episode = withoutCurrentResponse.slice(
    promptIndex < 0 ? contributionIndex : promptIndex,
    receptionIndex + 1,
  );
  let remaining = OBSERVATION_MAX_CHARACTERS;
  const selected: { role: 'user' | 'assistant'; content: string }[] = [];
  for (const turn of episode.slice(-OBSERVATION_MAX_TURNS).reverse()) {
    if (remaining === 0) break;
    const perTurn = turn.content.slice(-OBSERVATION_MAX_CHARACTERS_PER_TURN);
    const content = perTurn.slice(-remaining);
    selected.unshift({ role: turn.role, content });
    remaining -= content.length;
  }
  return Object.freeze(
    selected.map((turn, index) => Object.freeze({ ...turn, label: `t${index + 1}` })),
  );
}

function hasReceptionEvidence(
  turns: readonly { label: string; role: string; content: string }[],
  evidenceLabels: readonly string[],
): boolean {
  const selected = new Set(evidenceLabels);
  const reception = turns.at(-1);
  if (
    reception?.role !== 'user' ||
    !selected.has(reception.label) ||
    !hasExplicitRelationalReception(reception.content)
  ) {
    return false;
  }
  return turns.slice(0, -1).some((turn) => turn.role === 'assistant' && selected.has(turn.label));
}

function hasExplicitRelationalReception(content: string): boolean {
  const normalized = content.normalize('NFKC').toLocaleLowerCase('es').replace(/\s+/gu, ' ');
  return [
    /\b(?:me|nos) (?:gusta|encanta|sirve|ayud[oó]|conmovi[oó]|hizo (?:bien|re[ií]r|llorar|pensar))\b/u,
    /\b(?:mejor|peor) (?:la|esta|esa|tu) (?:conversaci[oó]n|respuesta|forma|manera)\b/u,
    /\b(?:tu|esta|esa) respuesta\b/u,
    /\b(?:lo que|c[oó]mo) (?:dijiste|contestaste|respondiste|interpretaste|explicaste|acompa[nñ]aste)\b/u,
    /\b(?:la )?forma (?:en )?que (?:dices|respondes|contestaste|interpretas|acompa[nñ]as|percibes)\b/u,
    /\b(?:as[ií] s[ií]|eso es justo|eso fue justo|exactamente as[ií])\b/u,
    /\b(?:no me gusta|no quiero que|prefiero que|son[oó] (?:forzado|artificial|fr[ií]o|natural))\b/u,
    /\b(?:se puso|me puse|nos pusimos) a llorar\b/u,
  ].some((pattern) => pattern.test(normalized));
}

function hashEvidence(
  turns: readonly { label: string; role: string; content: string }[],
  labels: readonly string[],
): string {
  const selected = new Set(labels);
  return createHash('sha256')
    .update(JSON.stringify(turns.filter(({ label }) => selected.has(label))), 'utf8')
    .digest('hex');
}
