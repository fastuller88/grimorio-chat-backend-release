import { OpenAIOrganicLineageObserver } from './openai-organic-lineage-observer';
import type { OrganicLineageDisposition } from '../../inference/application/lineage/evolve-organic-lineage';

describe('OpenAIOrganicLineageObserver', () => {
  it('uses mini, store false, and omits scope and resource identifiers', async () => {
    let captured: Readonly<Record<string, unknown>> | undefined;
    const create = jest.fn((body: Readonly<Record<string, unknown>>) => {
      captured = body;
      return Promise.resolve({
        output_text: JSON.stringify({
          kind: 'no_signal',
          reception: 'none',
          proposedDispositionKey: 'none',
          context: null,
          orientation: null,
          evidenceLabels: [],
        }),
      });
    });
    const observer = new OpenAIOrganicLineageObserver({ create }, 'gpt-5.4-mini');
    await observer.observe({
      turns: [{ label: 't1', role: 'user', content: 'Synthetic content' }],
      dispositions: [
        {
          key: 'private-style-key',
          ownerId: 'owner-private',
          relationshipId: 'grimorio-private',
          version: 2,
          state: 'mature',
          orientation: 'Warmth can accompany celebration.',
          contexts: ['celebration'],
          reinforcementSignalIds: ['response-private'],
          reinforcementEpisodeIds: ['conversation-private'],
          weakeningSignalIds: [],
          contradictionSignalIds: [],
          lastEvolvedAt: '2026-08-04T20:00:00.000Z',
        },
      ],
    });

    const request = captured;
    expect(request).toBeDefined();
    expect(request).toMatchObject({ model: 'gpt-5.4-mini', store: false, max_output_tokens: 300 });
    const payload = JSON.stringify(request);
    expect(payload).not.toContain('owner-private');
    expect(payload).not.toContain('grimorio-private');
    expect(payload).not.toContain('response-private');
    expect(payload).not.toContain('private-style-key');
    const providerInput = request?.input as [{ content: [{ text: string }] }];
    expect(JSON.parse(providerInput[0].content[0].text)).toEqual({
      turns: [{ label: 't1', role: 'user', content: 'Synthetic content' }],
    });
    expect(create).toHaveBeenCalledTimes(1);
    expect(payload).toContain('Synthetic content');
    expect(payload).toContain('how this person and the assistant converse together');
    expect(payload).toContain('one episode-level observation');
    expect(payload).toContain('factual correction');
    expect(payload).toContain('Assistant compliance is not reception');
    expect(payload).toContain('absence of complaint is not approval');
    expect(payload).toContain('immediately preceding assistant contribution');
    expect(payload).toContain('both the assistant contribution and the final user reception');
    expect(payload).toContain('proposedDispositionKey');
    expect(payload).toContain('pacing, visual breathing, paragraph density');
    expect(payload).toContain('never turn one successful shape into a fixed writing template');
    expect(payload).toContain('Readability is not brevity');
    expect(payload).toContain('Cadence, imagery, humor, and closure are different signals');
    expect(payload).not.toMatch(/minLength|maxLength|pattern/u);
  });

  it('maps an ephemeral disposition ref back to the exact durable key', async () => {
    const create = jest
      .fn()
      .mockResolvedValueOnce({
        output_text: JSON.stringify({
          kind: 'refinement',
          reception: 'explicit_relational',
          proposedDispositionKey: 'paced_readable_development',
          context: 'developed reflection that remained readable',
          orientation: 'Let distinct movements breathe without making the thought shorter.',
          evidenceLabels: ['t2', 't3'],
        }),
      })
      .mockResolvedValueOnce({ output_text: JSON.stringify({ targetRef: 'd1' }) });
    const observer = new OpenAIOrganicLineageObserver({ create }, 'gpt-5.4-mini');

    await expect(
      observer.observe({
        turns: [
          { label: 't1', role: 'assistant', content: 'Synthetic response' },
          { label: 't2', role: 'user', content: 'Synthetic reception' },
          { label: 't3', role: 'assistant', content: 'Synthetic acknowledgement' },
        ],
        dispositions: [existingDisposition('paced-meaning-making')],
      }),
    ).resolves.toMatchObject({
      kind: 'refinement',
      dispositionKey: 'paced-meaning-making',
    });
    expect(create).toHaveBeenCalledTimes(2);
    const calls = create.mock.calls as unknown as ReadonlyArray<
      readonly [Readonly<Record<string, unknown>>]
    >;
    const matchRequest = calls[1]?.[0] as Readonly<Record<string, unknown>>;
    const matchInput = matchRequest.input as [{ content: [{ text: string }] }];
    expect(JSON.parse(matchInput[0].content[0].text)).toMatchObject({
      dispositions: [{ ref: 'd1', state: 'emerging' }],
    });
    const matchPayload = JSON.stringify(matchRequest);
    expect(matchPayload).not.toContain('Synthetic response');
    expect(matchPayload).not.toContain('owner-private');
    expect(matchPayload).not.toContain('paced-meaning-making');
  });

  it('accepts a normalized key without matching when no disposition exists', async () => {
    const create = jest.fn().mockResolvedValue({
      output_text: JSON.stringify({
        kind: 'reinforcement',
        reception: 'explicit_relational',
        proposedDispositionKey: 'playful_recovery_after_mishaps',
        context: 'ordinary mishap received with humor',
        orientation: 'Shared humor can keep an ordinary mishap light when the person opens it.',
        evidenceLabels: ['t2'],
      }),
    });
    const observer = new OpenAIOrganicLineageObserver({ create }, 'gpt-5.4-mini');

    await expect(
      observer.observe({
        turns: [
          { label: 't1', role: 'assistant', content: 'Synthetic humor' },
          { label: 't2', role: 'user', content: 'Synthetic positive reception' },
        ],
        dispositions: [],
      }),
    ).resolves.toMatchObject({ dispositionKey: 'playful_recovery_after_mishaps' });
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('fails an unknown match ref closed to no signal', async () => {
    const observer = new OpenAIOrganicLineageObserver(
      {
        create: jest
          .fn()
          .mockResolvedValueOnce({
            output_text: JSON.stringify({
              kind: 'reinforcement',
              reception: 'explicit_relational',
              proposedDispositionKey: 'received_playful_humor',
              context: 'Synthetic context',
              orientation: 'Synthetic orientation',
              evidenceLabels: ['t2'],
            }),
          })
          .mockResolvedValueOnce({ output_text: JSON.stringify({ targetRef: 'd2' }) }),
      },
      'gpt-5.4-mini',
    );

    await expect(
      observer.observe({
        turns: [
          { label: 't1', role: 'assistant', content: 'Synthetic response' },
          { label: 't2', role: 'user', content: 'Synthetic reception' },
        ],
        dispositions: [existingDisposition('paced-meaning-making')],
      }),
    ).resolves.toEqual({
      kind: 'no_signal',
      dispositionKey: null,
      context: null,
      orientation: null,
      evidenceLabels: [],
    });
  });

  it('allows a contradiction to target only an existing disposition or abstain', async () => {
    const create = jest
      .fn()
      .mockResolvedValueOnce({
        output_text: JSON.stringify({
          kind: 'contradiction',
          reception: 'explicit_relational',
          proposedDispositionKey: 'direct_help_over_metaphor',
          context: 'The user rejected imagery in a practical exchange.',
          orientation: 'Use direct help instead of imagery for practical work.',
          evidenceLabels: ['t2'],
        }),
      })
      .mockResolvedValueOnce({ output_text: JSON.stringify({ targetRef: 'd1' }) });
    const observer = new OpenAIOrganicLineageObserver({ create }, 'gpt-5.4-mini');

    await expect(
      observer.observe({
        turns: [
          { label: 't1', role: 'assistant', content: 'Synthetic metaphor' },
          { label: 't2', role: 'user', content: 'Synthetic correction' },
        ],
        dispositions: [existingDisposition('contextual-image-and-stop')],
      }),
    ).resolves.toMatchObject({
      kind: 'contradiction',
      dispositionKey: 'contextual-image-and-stop',
    });
    const calls = create.mock.calls as unknown as ReadonlyArray<
      readonly [Readonly<Record<string, unknown>>]
    >;
    expect(calls[1]?.[0]).toMatchObject({
      text: {
        format: {
          schema: { properties: { targetRef: { enum: ['d1', 'none'] } } },
        },
      },
    });
  });

  it('fails an unnormalized new key closed before matching', async () => {
    const create = jest.fn().mockResolvedValue({
      output_text: JSON.stringify({
        kind: 'reinforcement',
        reception: 'explicit_relational',
        proposedDispositionKey: 'Continuidad discursiva en un solo bloque',
        context: 'Synthetic context',
        orientation: 'Synthetic orientation',
        evidenceLabels: ['t2'],
      }),
    });
    const observer = new OpenAIOrganicLineageObserver({ create }, 'gpt-5.4-mini');

    await expect(
      observer.observe({
        turns: [
          { label: 't1', role: 'assistant', content: 'Synthetic response' },
          { label: 't2', role: 'user', content: 'Synthetic reception' },
        ],
        dispositions: [existingDisposition('paced-meaning-making')],
      }),
    ).resolves.toEqual({
      kind: 'no_signal',
      dispositionKey: null,
      context: null,
      orientation: null,
      evidenceLabels: [],
    });
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('fails content-only reception closed to no signal', async () => {
    const observer = new OpenAIOrganicLineageObserver(
      {
        create: jest.fn().mockResolvedValue({
          output_text: JSON.stringify({
            kind: 'reinforcement',
            reception: 'content_only',
            proposedDispositionKey: 'gentle_name_correction',
            context: 'The user corrected a pet name.',
            orientation: 'Acknowledge the corrected name briefly.',
            evidenceLabels: ['t1'],
          }),
        }),
      },
      'gpt-5.4-mini',
    );

    await expect(
      observer.observe({
        turns: [{ label: 't1', role: 'user', content: 'Synthetic feedback' }],
        dispositions: [],
      }),
    ).resolves.toEqual({
      kind: 'no_signal',
      dispositionKey: null,
      context: null,
      orientation: null,
      evidenceLabels: [],
    });
  });
});

function existingDisposition(key: string): OrganicLineageDisposition {
  return {
    key,
    ownerId: 'owner-private',
    relationshipId: 'grimorio-private',
    version: 1,
    state: 'emerging' as const,
    orientation: 'Develop meaning with breathing room when it helps.',
    contexts: ['received reflective exchange'],
    reinforcementSignalIds: ['response-private'],
    reinforcementEpisodeIds: ['conversation-private'],
    weakeningSignalIds: [],
    contradictionSignalIds: [],
    lastEvolvedAt: '2026-08-04T20:00:00.000Z',
  };
}
