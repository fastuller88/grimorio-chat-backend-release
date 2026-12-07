import { CONTINUITY_CHAPTER_CONTENT_MAX_CHARACTERS } from '../../conversations/application/continuity-chapter-store.port';
import {
  CONTINUITY_CHAPTER_GENERATOR_MAX_OUTPUT_TOKENS,
  CONTINUITY_CHAPTER_GENERATOR_MODEL,
  CONTINUITY_CHAPTER_INSTRUCTION,
  ContinuityChapterGenerationError,
} from '../application/continuity-chapter-generator.port';
import {
  OpenAIContinuityChapterGeneratorAdapter,
  type OpenAIContinuityChapterResponse,
  UnavailableContinuityChapterGenerator,
} from './openai-continuity-chapter-generator.adapter';

const turns = [
  {
    label: 't1' as const,
    role: 'user' as const,
    content: 'Lila sigue perdida.',
    createdAt: '2026-08-04T12:00:00.000Z',
  },
  {
    label: 't2' as const,
    role: 'assistant' as const,
    content: 'La búsqueda continúa.',
    createdAt: '2026-08-04T12:01:00.000Z',
  },
] as const;

describe('OpenAIContinuityChapterGeneratorAdapter', () => {
  it('sends one frozen non-recursive Mini request and accepts only completed output', async () => {
    const create = jest.fn().mockResolvedValue({
      output_text: 'Lila sigue perdida y la búsqueda continúa.',
      model: 'gpt-5.4-mini-2026-03-17',
      status: 'completed',
    });
    const adapter = new OpenAIContinuityChapterGeneratorAdapter({ create });

    await expect(adapter.generate({ turns })).resolves.toEqual({
      content: 'Lila sigue perdida y la búsqueda continúa.',
      model: 'gpt-5.4-mini-2026-03-17',
      instruction: CONTINUITY_CHAPTER_INSTRUCTION,
    });
    expect(create).toHaveBeenCalledWith({
      model: CONTINUITY_CHAPTER_GENERATOR_MODEL,
      instructions: CONTINUITY_CHAPTER_INSTRUCTION.content,
      input: [
        {
          role: 'user',
          content: [{ type: 'input_text', text: JSON.stringify({ turns }) }],
        },
      ],
      max_output_tokens: CONTINUITY_CHAPTER_GENERATOR_MAX_OUTPUT_TOKENS,
      reasoning: { effort: 'none' },
      text: { verbosity: 'low' },
      service_tier: 'default',
      store: false,
    });
    expect(JSON.stringify(create.mock.calls)).not.toContain('previousNote');
    expect(JSON.stringify(create.mock.calls)).not.toContain('previousChapter');
    expect(JSON.stringify(create.mock.calls)).not.toContain('portrait');
  });

  it.each([
    {
      name: 'incomplete output',
      response: {
        output_text: 'Lila sigue...',
        model: CONTINUITY_CHAPTER_GENERATOR_MODEL,
        status: 'incomplete',
      } satisfies OpenAIContinuityChapterResponse,
      reason: 'incomplete_output',
    },
    {
      name: 'missing terminal status',
      response: {
        output_text: 'Lila sigue perdida.',
        model: CONTINUITY_CHAPTER_GENERATOR_MODEL,
      } satisfies OpenAIContinuityChapterResponse,
      reason: 'provider_failed',
    },
    {
      name: 'oversized text',
      response: {
        output_text: 'x'.repeat(CONTINUITY_CHAPTER_CONTENT_MAX_CHARACTERS + 1),
        model: CONTINUITY_CHAPTER_GENERATOR_MODEL,
        status: 'completed',
      } satisfies OpenAIContinuityChapterResponse,
      reason: 'invalid_output',
    },
    {
      name: 'substituted model',
      response: {
        output_text: 'Lila sigue perdida.',
        model: 'gpt-5.4-nano',
        status: 'completed',
      } satisfies OpenAIContinuityChapterResponse,
      reason: 'unexpected_model',
    },
  ])('rejects $name', async ({ response, reason }) => {
    const adapter = new OpenAIContinuityChapterGeneratorAdapter({
      create: jest.fn().mockResolvedValue(response),
    });

    await expect(adapter.generate({ turns })).rejects.toMatchObject({ reason });
  });

  it('normalizes provider failures and unavailable configuration without content', async () => {
    const adapter = new OpenAIContinuityChapterGeneratorAdapter({
      create: jest.fn().mockRejectedValue(new Error('sensitive provider detail')),
    });

    await expect(adapter.generate({ turns })).rejects.toEqual(
      new ContinuityChapterGenerationError('provider_failed'),
    );
    await expect(new UnavailableContinuityChapterGenerator().generate({ turns })).rejects.toEqual(
      new ContinuityChapterGenerationError('unavailable'),
    );
  });

  it('registers a zero-retry client and leaves recursive note refresh out of O* runtime wiring', () => {
    const inferenceSource = readFileSync('src/modules/inference/inference.module.ts', 'utf8');
    const assistantSource = readFileSync(
      'src/modules/assistant-inference/assistant-inference.module.ts',
      'utf8',
    );

    expect(inferenceSource).toContain(
      'if (!isUsableApiKey(apiKey)) return new UnavailableContinuityChapterGenerator()',
    );
    expect(inferenceSource).toMatch(
      /provide: CONTINUITY_CHAPTER_GENERATOR[\s\S]*?maxRetries: 0,[\s\S]*?new OpenAIContinuityChapterGeneratorAdapter/u,
    );
    expect(assistantSource).toContain('new CreateContinuityChapterUseCase(');
    expect(assistantSource).toContain('new PrepareContinuityPortraitUseCase(chapters)');
    expect(assistantSource).not.toContain('new RefreshContinuityNoteUseCase(');
  });
});
import { readFileSync } from 'node:fs';
