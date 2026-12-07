import type { OwnedConversationHistoryReader } from '../../../conversations/application/owned-conversation-history-reader';
import type { UserMessage } from '../../../conversations/domain/user-message';
import type {
  LivingMemoryAssessorCandidate,
  LivingMemoryAssessorExecutionResult,
  LivingMemoryAssessorInput,
  LivingMemoryAssessorRuntimeMetadata,
} from './living-memory-assessor.port';
import type { LivingMemoryDiagnosticEvent } from './living-memory-diagnostic.port';
import type { LivingMemoryCandidateWriter } from './living-memory-candidate-writer';
import type { MemoryPilotBudgetPort } from './memory-pilot-budget.port';
import type { MemoryCuratorCircuitBreakerPort } from './memory-curator-circuit-breaker.port';
import { ObserveLivingMemory } from './observe-living-memory';

const message: UserMessage = {
  id: 'message-3',
  ownerId: 'owner-a',
  conversationId: 'conversation-a',
  clientMessageId: 'client-3',
  role: 'user',
  content: 'Emocionada y nerviosa; ese primer campeonato fue importante para mí.',
  createdAt: new Date('2026-07-29T12:02:00.000Z'),
};

const defaultCandidate: LivingMemoryAssessorCandidate = {
  kind: 'episode',
  narrative: 'Participó en su primer campeonato y contó cómo se sintió.',
  authority: 'user_narrated',
  temporalScope: 'durable',
  sensitivity: 'normal',
  salienceSignals: ['life_event', 'emotional_salience'],
  evidenceLabels: ['t1', 't3'],
  facets: [
    {
      kind: 'event',
      content: 'Participó en su primer campeonato.',
      attribution: 'user_stated',
      evidenceLabels: ['t1'],
    },
    {
      kind: 'emotion',
      content: 'Estaba emocionada y nerviosa.',
      attribution: 'user_stated',
      evidenceLabels: ['t3'],
    },
  ],
};

const completed = (
  overrides: Partial<
    Extract<LivingMemoryAssessorExecutionResult, { outcome: 'completed' }>['assessment']
  > = {},
): LivingMemoryAssessorExecutionResult => ({
  outcome: 'completed',
  assessment: {
    disposition: 'observed',
    reasonCodes: ['significant_user_narrative'],
    candidate: defaultCandidate,
    ...overrides,
  },
  runtimeMetadata: metadata(),
});

describe('ObserveLivingMemory shadow', () => {
  it('assesses an owner-scoped multi-turn microepisode without exposing identifiers', async () => {
    const inputs: LivingMemoryAssessorInput[] = [];
    const diagnostics: LivingMemoryDiagnosticEvent[] = [];
    const observer = createObserver({
      assess: (input) => {
        inputs.push(input);
        return Promise.resolve(completed());
      },
      diagnostics,
    });

    await expect(observer.observe(message)).resolves.toEqual({ type: 'processed' });

    expect(inputs).toHaveLength(1);
    expect(inputs[0]?.messages).toEqual([
      expect.objectContaining({
        label: 't1',
        role: 'user',
        content: 'Participé en mi primer campeonato.',
      }),
      expect.objectContaining({
        label: 't2',
        role: 'assistant',
        content: '¿Cómo te sentiste?',
      }),
      expect.objectContaining({
        label: 't3',
        role: 'user',
        content: message.content,
      }),
    ]);
    expect(JSON.stringify(inputs)).not.toContain('owner-a');
    expect(JSON.stringify(inputs)).not.toContain('conversation-a');
    expect(JSON.stringify(inputs)).not.toContain('message-3');
    expect(observer.metrics).toMatchObject({
      assessorCalls: 1,
      supported: 1,
      rejected: 0,
    });
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]).toMatchObject({
      model: 'gpt-5.4-nano',
      store: false,
      microepisodeTurnCount: 3,
      backendOutcome: 'shadow_supported',
      disposition: 'observed',
      candidateKind: 'episode',
      facetCount: 2,
      writeApplied: false,
    });
    expect(JSON.stringify(diagnostics)).not.toContain(message.content);
    expect(JSON.stringify(diagnostics)).not.toContain('campeonato');
  });

  it('skips secrets, trivial greetings, temporary turns, and ineligible scopes', async () => {
    const assess = jest.fn();
    const base = createObserver({ assess });

    await expect(base.observe({ ...message, content: 'Hola.' })).resolves.toEqual({
      type: 'skipped',
    });
    await expect(
      base.observe({ ...message, content: 'Mi contraseña es secretísima.' }),
    ).resolves.toEqual({ type: 'skipped' });
    await expect(base.observe(message, { temporary: true })).resolves.toEqual({
      type: 'skipped',
    });
    await expect(createObserver({ assess, canObserve: false }).observe(message)).resolves.toEqual({
      type: 'ineligible',
    });
    expect(assess).not.toHaveBeenCalled();
  });

  it('rejects unknown evidence and never treats it as a supported memory', async () => {
    const diagnostics: LivingMemoryDiagnosticEvent[] = [];
    const observer = createObserver({
      assess: () =>
        Promise.resolve(
          completed({
            candidate: {
              ...defaultCandidate,
              evidenceLabels: ['t3', 't9'],
            },
          }),
        ),
      diagnostics,
    });

    await expect(observer.observe(message)).resolves.toEqual({ type: 'semantic_terminal' });
    expect(observer.metrics).toMatchObject({ rejected: 1, supported: 0 });
    expect(diagnostics[0]).toMatchObject({ backendOutcome: 'backend_rejected' });
  });

  it('contains provider failures and maps retryability without logging content', async () => {
    const diagnostics: LivingMemoryDiagnosticEvent[] = [];
    const observer = createObserver({
      assess: () =>
        Promise.resolve({
          outcome: 'invalid',
          runtimeMetadata: metadata({
            providerOutcome: 'error',
            schemaOutcome: 'not_available',
            errorCategory: 'provider_rate_limit_error',
          }),
        }),
      diagnostics,
    });

    await expect(observer.observe(message)).resolves.toEqual({
      type: 'transient_failure',
      code: 'rate_limited',
    });
    expect(diagnostics[0]).toMatchObject({
      backendOutcome: 'invalid',
      provider: { errorCategory: 'provider_rate_limit_error' },
    });
    expect(JSON.stringify(diagnostics)).not.toContain(message.content);
  });

  it('fails closed when owned history or scope is inconsistent', async () => {
    const assess = jest.fn();

    await expect(
      createObserver({ assess, historyAvailable: false }).observe(message),
    ).resolves.toEqual({ type: 'integrity_failure', code: 'scope_inconsistent' });
    await expect(
      createObserver({ assess, resolvedOwnerId: 'owner-b' }).observe(message),
    ).resolves.toEqual({ type: 'integrity_failure', code: 'message_missing' });
    expect(assess).not.toHaveBeenCalled();
  });

  it('governs candidate writes with idempotent budget and circuit controls', async () => {
    const write = jest.fn().mockResolvedValue({
      outcome: 'created',
      memoryId: 'living-memory-a',
    });
    const reserve = jest.fn().mockResolvedValue({
      outcome: 'reserved',
      reservationId: 'reservation-a',
    });
    const reconcile = jest.fn().mockResolvedValue(true);
    const recordSuccess = jest.fn().mockResolvedValue(undefined);
    const diagnostics: LivingMemoryDiagnosticEvent[] = [];
    const observer = createObserver({
      mode: 'candidate_write',
      assess: () => Promise.resolve(completed()),
      diagnostics,
      writer: { write },
      budget: {
        reserve,
        reconcile,
        deleteOwned: jest.fn(),
      },
      circuit: {
        acquire: jest.fn().mockResolvedValue({
          outcome: 'allowed',
          permitId: 'permit-a',
          state: 'closed',
        }),
        recordSuccess,
        recordTransientFailure: jest.fn(),
        releaseNeutral: jest.fn(),
        deleteOwned: jest.fn(),
      },
    });

    await expect(observer.observe(message, { attemptKey: 'attempt-a' })).resolves.toEqual({
      type: 'processed',
    });
    expect(reserve).toHaveBeenCalledWith(
      expect.objectContaining({
        scope: { ownerId: 'owner-a', grimorioId: 'grimorio-a' },
        attemptKey: 'attempt-a',
        maximumOutputTokens: 1_600,
      }),
    );
    expect(reconcile).toHaveBeenCalledWith(
      expect.objectContaining({
        reservationId: 'reservation-a',
        inputTokens: 120,
        outputTokens: 40,
      }),
    );
    expect(recordSuccess).toHaveBeenCalledWith('permit-a', new Date('2026-07-29T12:03:00.000Z'));
    expect(write).toHaveBeenCalledTimes(1);
    expect(diagnostics[0]).toMatchObject({
      backendOutcome: 'candidate_write_created',
      writeApplied: true,
    });
  });

  it('records a safe stable reason when the candidate writer rejects retention', async () => {
    const diagnostics: LivingMemoryDiagnosticEvent[] = [];
    const observer = createObserver({
      mode: 'candidate_write',
      assess: () =>
        Promise.resolve(
          completed({
            disposition: 'candidate',
            candidate: {
              ...defaultCandidate,
              temporalScope: 'bounded',
            },
          }),
        ),
      diagnostics,
      writer: {
        write: () =>
          Promise.resolve({
            outcome: 'no_write',
            reason: 'living_memory_expiration_required',
          }),
      },
    });

    await expect(observer.observe(message)).resolves.toEqual({ type: 'processed' });
    expect(diagnostics[0]).toMatchObject({
      backendOutcome: 'candidate_write_no_write',
      writeReason: 'living_memory_expiration_required',
      writeApplied: false,
    });
    expect(JSON.stringify(diagnostics)).not.toContain(message.content);
  });

  it('does not expose an unclassified writer reason in diagnostics', async () => {
    const diagnostics: LivingMemoryDiagnosticEvent[] = [];
    const observer = createObserver({
      mode: 'candidate_write',
      assess: () => Promise.resolve(completed({ disposition: 'candidate' })),
      diagnostics,
      writer: {
        write: () =>
          Promise.resolve({
            outcome: 'no_write',
            reason: `unexpected:${message.content}`,
          }),
      },
    });

    await expect(observer.observe(message)).resolves.toEqual({ type: 'processed' });
    expect(diagnostics[0]).toMatchObject({
      backendOutcome: 'candidate_write_no_write',
      writeReason: 'unclassified_write_rejection',
    });
    expect(JSON.stringify(diagnostics)).not.toContain(message.content);
  });

  it('does not call Nano or write when the governed budget denies the attempt', async () => {
    const assess = jest.fn();
    const write = jest.fn();
    const releaseNeutral = jest.fn().mockResolvedValue(undefined);
    const observer = createObserver({
      mode: 'candidate_write',
      assess,
      writer: { write },
      budget: {
        reserve: jest.fn().mockResolvedValue({
          outcome: 'denied',
          code: 'request_limit',
        }),
        reconcile: jest.fn(),
        deleteOwned: jest.fn(),
      },
      circuit: {
        acquire: jest.fn().mockResolvedValue({
          outcome: 'allowed',
          permitId: 'permit-a',
          state: 'closed',
        }),
        recordSuccess: jest.fn(),
        recordTransientFailure: jest.fn(),
        releaseNeutral,
        deleteOwned: jest.fn(),
      },
    });

    await expect(observer.observe(message)).resolves.toEqual({
      type: 'transient_failure',
      code: 'provider_unavailable',
    });
    expect(assess).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
    expect(releaseNeutral).toHaveBeenCalled();
  });
});

function createObserver(input: {
  assess: (value: LivingMemoryAssessorInput) => Promise<LivingMemoryAssessorExecutionResult>;
  diagnostics?: LivingMemoryDiagnosticEvent[];
  canObserve?: boolean;
  historyAvailable?: boolean;
  resolvedOwnerId?: string;
  mode?: 'shadow' | 'candidate_write';
  writer?: LivingMemoryCandidateWriter;
  budget?: MemoryPilotBudgetPort;
  circuit?: MemoryCuratorCircuitBreakerPort;
}): ObserveLivingMemory {
  const history: OwnedConversationHistoryReader = {
    listOwnedConversations: () => Promise.resolve([]),
    readOwnedPreviousConversationHistory: () => Promise.resolve(null),
    readOwnedConversationHistory: () =>
      Promise.resolve(
        input.historyAvailable === false
          ? null
          : [
              {
                turnId: 'message-1',
                sourceUserMessageId: 'message-1',
                sourceMessageId: 'message-1',
                role: 'user',
                content: 'Participé en mi primer campeonato.',
                createdAt: new Date('2026-07-29T12:00:00.000Z'),
              },
              {
                turnId: 'response-2',
                sourceUserMessageId: 'message-1',
                sourceMessageId: 'message-1',
                role: 'assistant',
                content: '¿Cómo te sentiste?',
                createdAt: new Date('2026-07-29T12:01:00.000Z'),
              },
              {
                turnId: message.id,
                sourceUserMessageId: message.id,
                sourceMessageId: message.id,
                role: 'user',
                content: message.content,
                createdAt: message.createdAt,
              },
            ],
      ),
  };
  return new ObserveLivingMemory(
    input.mode ?? 'shadow',
    { assess: input.assess },
    history,
    {
      resolveDefaultOwnerScope: (ownerId) => Promise.resolve({ ownerId, grimorioId: 'grimorio-a' }),
      resolveOwnedConversationScope: () =>
        Promise.resolve({
          ownerId: input.resolvedOwnerId ?? 'owner-a',
          grimorioId: 'grimorio-a',
        }),
    },
    { canObserve: () => input.canObserve ?? true },
    {
      record: (event) => {
        input.diagnostics?.push(event);
      },
    },
    () => new Date('2026-07-29T12:03:00.000Z'),
    input.writer,
    input.budget,
    input.budget === undefined
      ? undefined
      : {
          requests: 10,
          inputTokens: 100_000,
          outputTokens: 10_000,
          costMicrounits: 100_000,
        },
    input.circuit,
    input.circuit === undefined
      ? undefined
      : {
          failureThreshold: 3,
          failureWindowMs: 60_000,
          cooldownMs: 60_000,
          halfOpenProbes: 1,
        },
  );
}

function metadata(
  overrides: Partial<LivingMemoryAssessorRuntimeMetadata> = {},
): LivingMemoryAssessorRuntimeMetadata {
  return {
    providerOutcome: 'completed',
    schemaOutcome: 'valid',
    latencyMs: 25,
    inputTokens: 120,
    outputTokens: 40,
    cachedInputTokens: 0,
    reasoningTokens: 0,
    model: 'gpt-5.4-nano',
    ...overrides,
  };
}
