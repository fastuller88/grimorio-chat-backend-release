import { createHash } from 'node:crypto';
import type {
  UserMessageObservationOutcome,
  UserMessageObserver,
} from '../../../conversations/application/ports/user-message-observer';
import type { GrimorioScopeResolverPort } from '../../../conversations/application/grimorio-scope-resolver.port';
import type { OwnedConversationHistoryReader } from '../../../conversations/application/owned-conversation-history-reader';
import type { UserMessage } from '../../../conversations/domain/user-message';
import type { MemoryEvolutionMode } from '../domain/memory-evolution';
import {
  LIVING_MEMORY_ASSESSOR_CONTRACT_VERSION,
  LIVING_MEMORY_ASSESSOR_INSTRUCTIONS_HASH,
  LIVING_MEMORY_ASSESSOR_MODEL,
  LIVING_MEMORY_ASSESSOR_SCHEMA_HASH,
  LIVING_MEMORY_ASSESSOR_MAXIMUM_OUTPUT_TOKENS,
  estimateLivingMemoryAssessorProviderInputTokens,
} from './living-memory-assessor-request';
import type {
  LivingMemoryAssessorPort,
  LivingMemoryAssessorResult,
  LivingMemoryAssessorRuntimeMetadata,
} from './living-memory-assessor.port';
import type {
  LivingMemoryDiagnosticPort,
  LivingMemoryWriteDiagnosticReason,
} from './living-memory-diagnostic.port';
import { buildLivingMemoryMicroepisode } from './living-memory-microepisode';
import type { MemoryEvolutionObservationEligibilityPort } from './memory-evolution-observation-eligibility.port';
import { hashMemoryEvolutionScope } from './memory-evolution-observation-eligibility.port';
import { evaluateMemoryGate } from './memory-observation-gate';
import type { LivingMemoryCandidateWriter } from './living-memory-candidate-writer';
import { NoopLivingMemoryCandidateWriter } from './living-memory-candidate-writer';
import type { MemoryPilotBudgetLimits, MemoryPilotBudgetPort } from './memory-pilot-budget.port';
import type {
  MemoryCircuitBreakerPolicy,
  MemoryCuratorCircuitBreakerPort,
} from './memory-curator-circuit-breaker.port';
import {
  priceLivingMemoryAssessorUsage,
  reserveLivingMemoryAssessorCost,
} from './living-memory-assessor-rate-card';

export interface LivingMemoryObservationMetrics {
  observed: number;
  skipped: number;
  ineligible: number;
  assessorCalls: number;
  supported: number;
  abstained: number;
  rejected: number;
  failures: number;
}

export class ObserveLivingMemory implements UserMessageObserver {
  readonly metrics: LivingMemoryObservationMetrics = {
    observed: 0,
    skipped: 0,
    ineligible: 0,
    assessorCalls: 0,
    supported: 0,
    abstained: 0,
    rejected: 0,
    failures: 0,
  };

  constructor(
    private readonly mode: MemoryEvolutionMode,
    private readonly assessor: LivingMemoryAssessorPort,
    private readonly history: OwnedConversationHistoryReader,
    private readonly scopes: GrimorioScopeResolverPort,
    private readonly eligibility: MemoryEvolutionObservationEligibilityPort,
    private readonly diagnostics: LivingMemoryDiagnosticPort,
    private readonly now: () => Date = () => new Date(),
    private readonly writer: LivingMemoryCandidateWriter = new NoopLivingMemoryCandidateWriter(),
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
    if (gate.detectedSignals.includes('secret') || gate.detectedSignals.includes('trivial')) {
      this.metrics.skipped += 1;
      return { type: 'skipped' };
    }

    const scope = await this.resolveScope(message);
    if (scope === null) return { type: 'integrity_failure', code: 'scope_inconsistent' };
    if (!(await this.eligibility.canObserve(scope))) {
      this.metrics.ineligible += 1;
      return { type: 'ineligible' };
    }
    const history = await this.history.readOwnedConversationHistory(
      message.conversationId,
      message.ownerId,
      { asOf: message.createdAt },
    );
    if (history === null) {
      this.metrics.failures += 1;
      return { type: 'integrity_failure', code: 'scope_inconsistent' };
    }
    const built = buildLivingMemoryMicroepisode({
      scope: { ...scope, conversationId: message.conversationId },
      currentMessageId: message.id,
      turns: history.map((turn) => ({
        ownerId: message.ownerId,
        grimorioId: scope.grimorioId,
        conversationId: message.conversationId,
        messageId: turn.turnId,
        role: turn.role,
        content: turn.content,
        observedAt: turn.createdAt.toISOString(),
      })),
    });
    if (!built.ok) {
      this.metrics.failures += 1;
      return { type: 'integrity_failure', code: 'message_missing' };
    }

    let permitId: string | undefined;
    if (this.circuitBreaker !== undefined && this.circuitPolicy !== undefined) {
      const permission = await this.circuitBreaker.acquire(scope, this.now(), this.circuitPolicy);
      if (permission.outcome === 'denied')
        return { type: 'transient_failure', code: 'provider_unavailable' };
      permitId = permission.permitId;
    }
    const estimatedProviderInputTokens = estimateLivingMemoryAssessorProviderInputTokens(
      built.microepisode.assessorInput,
    );
    let reservationId: string | undefined;
    if (this.budget !== undefined && this.budgetLimits !== undefined) {
      const reservation = await this.budget.reserve({
        scope,
        attemptKey: options?.attemptKey ?? message.id,
        now: this.now(),
        estimatedInputTokens: estimatedProviderInputTokens,
        maximumOutputTokens: LIVING_MEMORY_ASSESSOR_MAXIMUM_OUTPUT_TOKENS,
        estimatedCostMicrounits: reserveLivingMemoryAssessorCost(
          estimatedProviderInputTokens,
          LIVING_MEMORY_ASSESSOR_MAXIMUM_OUTPUT_TOKENS,
        ),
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

    this.metrics.assessorCalls += 1;
    const result = await this.assessor.assess(built.microepisode.assessorInput);
    if (reservationId !== undefined) {
      const metadata = result.runtimeMetadata;
      await this.budget?.reconcile({
        reservationId,
        inputTokens: metadata.inputTokens ?? estimatedProviderInputTokens,
        outputTokens: metadata.outputTokens ?? LIVING_MEMORY_ASSESSOR_MAXIMUM_OUTPUT_TOKENS,
        actualCostMicrounits:
          metadata.inputTokens === null || metadata.outputTokens === null
            ? null
            : priceLivingMemoryAssessorUsage({
                model: metadata.model ?? '',
                serviceTier: metadata.serviceTier ?? 'default',
                inputTokens: metadata.inputTokens,
                cachedInputTokens: metadata.cachedInputTokens,
                outputTokens: metadata.outputTokens,
                reasoningTokens: metadata.reasoningTokens,
              }),
        reconciledAt: this.now(),
      });
    }
    const classified = result.outcome === 'completed' ? undefined : classifyFailure(result);
    if (permitId !== undefined) {
      if (classified?.type === 'transient_failure') {
        await this.circuitBreaker?.recordTransientFailure(
          permitId,
          this.now(),
          this.circuitPolicy!,
        );
      } else if (result.outcome === 'completed') {
        await this.circuitBreaker?.recordSuccess(permitId, this.now());
      } else {
        await this.circuitBreaker?.releaseNeutral(permitId, this.now());
      }
    }
    if (result.outcome !== 'completed') {
      this.metrics.failures += 1;
      this.record(message, scope, built.microepisode, result.runtimeMetadata, result.outcome);
      return classified!;
    }
    const resolution = built.microepisode.resolve(result.assessment);
    if (!resolution.ok) {
      this.metrics.rejected += 1;
      this.record(
        message,
        scope,
        built.microepisode,
        result.runtimeMetadata,
        'backend_rejected',
        result.assessment,
      );
      return { type: 'semantic_terminal' };
    }
    const disposition = resolution.assessment.disposition;
    if (disposition === 'ignore' || disposition === 'route_to_lineage') {
      this.metrics.abstained += 1;
    } else {
      this.metrics.supported += 1;
    }
    let writeApplied = false;
    let writeReason: LivingMemoryWriteDiagnosticReason | undefined;
    let backendOutcome =
      disposition === 'ignore' || disposition === 'route_to_lineage'
        ? 'abstention'
        : 'shadow_supported';
    if (
      this.mode === 'candidate_write' &&
      disposition !== 'ignore' &&
      disposition !== 'route_to_lineage'
    ) {
      const execution = await this.writer.write({
        assessment: resolution.assessment,
        sourceMessageId: message.id,
        observedAt: this.now(),
      });
      writeApplied = execution.outcome === 'created' || execution.outcome === 'already_applied';
      backendOutcome = `candidate_write_${execution.outcome}`;
      writeReason = 'reason' in execution ? safeWriteReason(execution.reason) : undefined;
    }
    this.record(
      message,
      scope,
      built.microepisode,
      result.runtimeMetadata,
      backendOutcome,
      result.assessment,
      writeApplied,
      writeReason,
    );
    return disposition === 'ignore' || disposition === 'route_to_lineage'
      ? { type: 'semantic_terminal' }
      : { type: 'processed' };
  }

  private async resolveScope(
    message: UserMessage,
  ): Promise<{ readonly ownerId: string; readonly grimorioId: string } | null> {
    try {
      return await this.scopes.resolveOwnedConversationScope({
        ownerId: message.ownerId,
        conversationId: message.conversationId,
      });
    } catch {
      this.metrics.failures += 1;
      return null;
    }
  }

  private record(
    message: UserMessage,
    scope: { readonly ownerId: string; readonly grimorioId: string },
    microepisode: {
      readonly assessorInput: { readonly messages: readonly unknown[] };
      readonly estimatedTokens: number;
    },
    provider: LivingMemoryAssessorRuntimeMetadata,
    backendOutcome: string,
    assessment?: LivingMemoryAssessorResult,
    writeApplied = false,
    writeReason?: LivingMemoryWriteDiagnosticReason,
  ): void {
    this.diagnostics.record({
      timestamp: this.now().toISOString(),
      contractVersion: LIVING_MEMORY_ASSESSOR_CONTRACT_VERSION,
      instructionsHash: LIVING_MEMORY_ASSESSOR_INSTRUCTIONS_HASH,
      schemaHash: LIVING_MEMORY_ASSESSOR_SCHEMA_HASH,
      model: LIVING_MEMORY_ASSESSOR_MODEL,
      store: false,
      messageHash: createHash('sha256').update(message.id).digest('hex'),
      scopeHash: hashMemoryEvolutionScope(scope),
      microepisodeTurnCount: microepisode.assessorInput.messages.length,
      microepisodeEstimatedTokens: microepisode.estimatedTokens,
      provider,
      backendOutcome,
      ...(writeReason === undefined ? {} : { writeReason }),
      ...(assessment?.disposition === undefined ? {} : { disposition: assessment.disposition }),
      ...(assessment?.candidate?.kind === undefined
        ? {}
        : {
            candidateKind: assessment.candidate.kind,
            facetCount: assessment.candidate.facets.length,
          }),
      writeApplied,
    });
  }
}

function safeWriteReason(reason: string): LivingMemoryWriteDiagnosticReason {
  switch (reason) {
    case 'candidate_write_disabled':
    case 'living_memory_assessment_invalid':
    case 'living_memory_disposition_not_persistable':
    case 'living_memory_retention_not_persistable':
    case 'living_memory_expiration_required':
    case 'write_scope_not_eligible':
    case 'candidate_idempotency_conflict':
      return reason;
    default:
      return 'unclassified_write_rejection';
  }
}

function classifyFailure(
  result: Exclude<
    Awaited<ReturnType<LivingMemoryAssessorPort['assess']>>,
    { outcome: 'completed' }
  >,
): UserMessageObservationOutcome {
  if (result.outcome === 'refused') return { type: 'terminal_failure', code: 'refusal' };
  if (result.outcome === 'truncated') return { type: 'terminal_failure', code: 'truncated' };
  const category = result.runtimeMetadata.errorCategory;
  if (category === 'provider_timeout_error') return { type: 'transient_failure', code: 'timeout' };
  if (category === 'provider_rate_limit_error')
    return { type: 'transient_failure', code: 'rate_limited' };
  if (category === 'provider_unavailable_error')
    return { type: 'transient_failure', code: 'provider_unavailable' };
  if (category === 'provider_transport_error')
    return { type: 'transient_failure', code: 'transport' };
  if (category === 'provider_request_error')
    return { type: 'terminal_failure', code: 'bad_request' };
  return { type: 'terminal_failure', code: 'schema_invalid' };
}
