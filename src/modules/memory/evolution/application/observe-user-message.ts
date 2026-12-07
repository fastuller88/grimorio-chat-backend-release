import { createHash } from 'node:crypto';
import type { UserMessage } from '../../../conversations/domain/user-message';
import type {
  UserMessageObservationOutcome,
  UserMessageObserver,
} from '../../../conversations/application/ports/user-message-observer';
import type { GrimorioScopeResolverPort } from '../../../conversations/application/grimorio-scope-resolver.port';
import type { MemoryCuratorPort } from './memory-curator.port';
import {
  MEMORY_CURATOR_PROMPT_HASH,
  MEMORY_CURATOR_PROMPT_VERSION,
  MEMORY_CURATOR_PROVIDER_SCHEMA_HASH,
  estimateMemoryCuratorProviderInputTokens,
} from './memory-curator-request';
import type { MemoryEvolutionPlanExecutorPort } from './memory-evolution-plan-executor.port';
import type { MemoryEvolutionObservationEligibilityPort } from './memory-evolution-observation-eligibility.port';
import { hashMemoryEvolutionScope } from './memory-evolution-observation-eligibility.port';
import type { MemoryEvolutionDiagnosticPort } from './memory-evolution-diagnostic.port';
import type { MemoryPilotBudgetLimits, MemoryPilotBudgetPort } from './memory-pilot-budget.port';
import type {
  MemoryCircuitBreakerPolicy,
  MemoryCuratorCircuitBreakerPort,
} from './memory-curator-circuit-breaker.port';
import { priceMemoryCuratorUsage, reserveMemoryCuratorCost } from './memory-curator-rate-card';
import { evaluateMemoryGate, type MemoryGateDecision } from './memory-observation-gate';
import { validateMemoryCuratorResult, validateMemoryProposal } from './memory-proposal-validator';
import type { RelatedMemorySelectorPort } from './related-memory-selector.port';
import type {
  EvolutionMemoryKind,
  MemoryEvolutionMode,
  MemoryEpisodeInput,
  RelatedMemoryActionHint,
  MemoryCuratorResult,
  MemoryProposal,
} from '../domain/memory-evolution';

export interface MemoryEvolutionMetrics {
  observed: number;
  skipped: number;
  curatorCalls: number;
  emptyResults: number;
  validated: number;
  rejected: number;
  duplicates: number;
  executed: number;
  noWrites: number;
  failures: number;
  ineligible: number;
}

export class ObserveUserMessage implements UserMessageObserver {
  readonly metrics: MemoryEvolutionMetrics = {
    observed: 0,
    skipped: 0,
    curatorCalls: 0,
    emptyResults: 0,
    validated: 0,
    rejected: 0,
    duplicates: 0,
    executed: 0,
    noWrites: 0,
    failures: 0,
    ineligible: 0,
  };
  constructor(
    private readonly mode: MemoryEvolutionMode,
    private readonly curator: MemoryCuratorPort,
    private readonly relatedMemorySelector: RelatedMemorySelectorPort,
    private readonly scopes: GrimorioScopeResolverPort,
    private readonly executor: MemoryEvolutionPlanExecutorPort,
    private readonly observationEligibility: MemoryEvolutionObservationEligibilityPort = {
      canObserve: () => false,
    },
    private readonly diagnostics: MemoryEvolutionDiagnosticPort = { record: () => undefined },
    private readonly now: () => Date = () => new Date(),
    private readonly budget?: MemoryPilotBudgetPort,
    private readonly budgetLimits?: MemoryPilotBudgetLimits,
    private readonly circuitBreaker?: MemoryCuratorCircuitBreakerPort,
    private readonly circuitPolicy?: MemoryCircuitBreakerPolicy,
  ) {}
  async observe(
    message: UserMessage,
    options?: { readonly temporary?: boolean; readonly attemptKey?: string },
  ): Promise<UserMessageObservationOutcome> {
    if (this.mode === 'off' || options?.temporary === true) return { type: 'skipped' };
    this.metrics.observed += 1;
    const gate = evaluateMemoryGate(message.content);
    if (gate.outcome === 'skip') {
      this.metrics.skipped += 1;
      return { type: 'skipped' };
    }
    let scope;
    try {
      scope = await this.scopes.resolveOwnedConversationScope({
        ownerId: message.ownerId,
        conversationId: message.conversationId,
      });
    } catch {
      this.metrics.failures += 1;
      return { type: 'integrity_failure', code: 'scope_inconsistent' };
    }
    if (scope === null) {
      this.metrics.failures += 1;
      return { type: 'integrity_failure', code: 'scope_inconsistent' };
    }
    if (!(await this.observationEligibility.canObserve(scope))) {
      this.metrics.ineligible += 1;
      return { type: 'ineligible' };
    }
    const selection = await this.relatedMemorySelector.select({
      scope,
      currentMessageId: message.id,
      currentText: message.content,
      ...deriveSelectionHints(gate),
      now: this.now().toISOString(),
    });
    const episode: MemoryEpisodeInput = {
      scope,
      messages: [
        {
          id: message.id,
          role: 'user',
          content: message.content,
          observedAt: message.createdAt.toISOString(),
        },
      ],
      evidence: [
        {
          ownerId: message.ownerId,
          grimorioId: scope.grimorioId,
          conversationId: message.conversationId,
          messageId: message.id,
          role: 'user',
          observedAt: message.createdAt.toISOString(),
        },
      ],
      relatedCandidates: selection.items,
      estimatedInputTokens: gate.estimatedInputTokens,
    };
    let permitId: string | undefined;
    if (this.circuitBreaker !== undefined && this.circuitPolicy !== undefined) {
      const permission = await this.circuitBreaker.acquire(scope, this.now(), this.circuitPolicy);
      if (permission.outcome === 'denied')
        return { type: 'transient_failure', code: 'provider_unavailable' };
      permitId = permission.permitId;
    }
    let reservationId: string | undefined;
    if (this.budget !== undefined && this.budgetLimits !== undefined) {
      const providerInputTokens = estimateMemoryCuratorProviderInputTokens(episode).totalTokens;
      const reservation = await this.budget.reserve({
        scope,
        attemptKey: options?.attemptKey ?? message.id,
        now: this.now(),
        estimatedInputTokens: providerInputTokens,
        maximumOutputTokens: 400,
        estimatedCostMicrounits: reserveMemoryCuratorCost(providerInputTokens, 400),
        limits: this.budgetLimits,
      });
      if (reservation.outcome === 'denied') {
        if (permitId !== undefined) await this.circuitBreaker?.releaseNeutral(permitId, this.now());
        return reservation.code === 'pricing_unavailable'
          ? { type: 'terminal_failure', code: 'configuration' }
          : { type: 'transient_failure', code: 'provider_unavailable' };
      }
      reservationId = reservation.reservationId;
    }
    this.metrics.curatorCalls += 1;
    const result = await this.curator.analyze(episode);
    if (reservationId !== undefined) {
      const metadata = result.runtimeMetadata;
      await this.budget?.reconcile({
        reservationId,
        inputTokens:
          metadata?.inputTokens ?? estimateMemoryCuratorProviderInputTokens(episode).totalTokens,
        outputTokens: metadata?.outputTokens ?? 400,
        actualCostMicrounits:
          metadata?.inputTokens == null || metadata.outputTokens == null
            ? null
            : priceMemoryCuratorUsage({
                model: metadata.model ?? '',
                serviceTier: metadata.serviceTier ?? '',
                inputTokens: metadata.inputTokens,
                cachedInputTokens: metadata.cachedInputTokens ?? 0,
                cacheWriteTokens: metadata.cacheWriteTokens ?? 0,
                outputTokens: metadata.outputTokens,
                reasoningTokens: metadata.reasoningTokens ?? 0,
              }),
        reconciledAt: this.now(),
      });
    }
    const classified = result.outcome === 'completed' ? undefined : classifyCuratorFailure(result);
    if (permitId !== undefined) {
      if (classified?.type === 'transient_failure')
        await this.circuitBreaker?.recordTransientFailure(
          permitId,
          this.now(),
          this.circuitPolicy!,
        );
      else if (result.outcome === 'completed')
        await this.circuitBreaker?.recordSuccess(permitId, this.now());
      else await this.circuitBreaker?.releaseNeutral(permitId, this.now());
    }
    if (result.outcome !== 'completed') {
      this.metrics.failures += 1;
      this.recordDiagnostic(message.id, scope, gate, selection, result, 'not_evaluated');
      return classified!;
    }
    if (validateMemoryCuratorResult(result) !== null) {
      this.metrics.failures += 1;
      this.recordDiagnostic(message.id, scope, gate, selection, result, 'schema_invalid');
      return { type: 'terminal_failure', code: 'schema_invalid' };
    }
    if (result.proposals.length === 0) {
      this.metrics.emptyResults += 1;
      this.recordDiagnostic(message.id, scope, gate, selection, result, 'abstention');
      return { type: 'semantic_terminal' };
    }
    let semanticTerminal = false;
    for (const proposal of result.proposals) {
      const key = createHash('sha256')
        .update(
          [message.ownerId, scope.grimorioId, message.id, MEMORY_CURATOR_PROMPT_VERSION].join(
            '\u0000',
          ),
        )
        .digest('hex');
      const validation = validateMemoryProposal(proposal, episode, this.now(), key);
      this.recordDiagnostic(message.id, scope, gate, selection, result, validation.type, proposal);
      if (validation.type === 'rejection' || validation.type === 'abstention') {
        this.metrics.rejected += 1;
        semanticTerminal = true;
      } else this.metrics.validated += 1;
      if (this.mode === 'shadow') {
        this.metrics.noWrites += 1;
        continue;
      }
      let execution;
      try {
        execution = await this.executor.execute({
          ownerId: scope.ownerId,
          grimorioId: scope.grimorioId,
          sourceMessageId: message.id,
          decision: validation,
          observedAt: this.now(),
        });
      } catch {
        this.metrics.failures += 1;
        continue;
      }
      if (execution.outcome === 'already_applied') this.metrics.duplicates += 1;
      if (execution.outcome === 'no_write' || execution.outcome === 'not_executable')
        this.metrics.noWrites += 1;
      else if (execution.outcome === 'conflict') this.metrics.failures += 1;
      else this.metrics.executed += 1;
    }
    return { type: semanticTerminal ? 'semantic_terminal' : 'processed' };
  }

  private recordDiagnostic(
    messageId: string,
    scope: { readonly ownerId: string; readonly grimorioId: string },
    gate: MemoryGateDecision,
    selection: { readonly items: readonly unknown[]; readonly reasonCode: string },
    result: MemoryCuratorResult,
    backendOutcome: string,
    proposal?: MemoryProposal,
  ): void {
    this.diagnostics.record({
      timestamp: this.now().toISOString(),
      promptVersion: MEMORY_CURATOR_PROMPT_VERSION,
      promptHash: MEMORY_CURATOR_PROMPT_HASH,
      schemaHash: MEMORY_CURATOR_PROVIDER_SCHEMA_HASH,
      model: 'gpt-5.6-luna',
      reasoningEffort: 'low',
      textVerbosity: 'low',
      maximumOutputTokens: 400,
      store: false,
      messageHash: createHash('sha256').update(messageId).digest('hex'),
      scopeHash: hashMemoryEvolutionScope(scope),
      gateOutcome: gate.outcome,
      relatedCandidateCount: selection.items.length,
      relationLevels: [selection.reasonCode],
      provider: result.runtimeMetadata ?? {
        providerOutcome: result.outcome,
        schemaOutcome: result.outcome === 'completed' ? 'valid' : 'not_available',
        latencyMs: 0,
        inputTokens: null,
        outputTokens: null,
      },
      backendOutcome,
      ...(proposal === undefined ? {} : { planType: proposal.action }),
      ...(proposal?.kind === undefined ? {} : { memoryKind: proposal.kind }),
      ...(proposal === undefined
        ? {}
        : {
            explicitness: proposal.explicitness,
            temporalScope: proposal.temporalScope,
            sensitivity: proposal.sensitivity,
          }),
      writeApplied: false,
    });
  }
}

function classifyCuratorFailure(result: MemoryCuratorResult): UserMessageObservationOutcome {
  if (result.runtimeMetadata?.providerOutcome === 'refused')
    return { type: 'terminal_failure', code: 'refusal' };
  if (result.runtimeMetadata?.providerOutcome === 'truncated')
    return { type: 'terminal_failure', code: 'truncated' };
  const category = result.runtimeMetadata?.errorCategory;
  if (category === 'rate_limit') return { type: 'transient_failure', code: 'rate_limited' };
  if (category === 'timeout') return { type: 'transient_failure', code: 'timeout' };
  if (category === 'unavailable')
    return { type: 'transient_failure', code: 'provider_unavailable' };
  if (category === 'transport') return { type: 'transient_failure', code: 'transport' };
  if (category === 'auth') return { type: 'terminal_failure', code: 'configuration' };
  if (category === 'request') return { type: 'terminal_failure', code: 'bad_request' };
  return { type: 'terminal_failure', code: 'schema_invalid' };
}

export function deriveSelectionHints(gate: MemoryGateDecision): {
  readonly actionHint: RelatedMemoryActionHint;
  readonly kindHints: readonly EvolutionMemoryKind[];
} {
  const signals = new Set(gate.detectedSignals);
  if (signals.has('explicit_forget')) return { actionHint: 'forget', kindHints: [] };
  if (signals.has('symbol')) return { actionHint: 'symbol_recurrence', kindHints: ['symbol'] };
  if (signals.has('project_state'))
    return { actionHint: 'project_update', kindHints: ['project_state'] };
  if (signals.has('explicit_correction'))
    return {
      actionHint: 'correct',
      kindHints: signals.has('stable_preference') ? ['preference'] : [],
    };
  if (signals.has('stable_preference')) return { actionHint: 'create', kindHints: ['preference'] };
  if (signals.has('conversation_convention'))
    return { actionHint: 'create', kindHints: ['conversation_convention'] };
  return { actionHint: 'create', kindHints: [] };
}
