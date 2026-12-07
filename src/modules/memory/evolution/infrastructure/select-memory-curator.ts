import OpenAI from 'openai';
import type { MemoryCuratorPort } from '../application/memory-curator.port';
import { DisabledMemoryCurator } from '../application/disabled-memory-curator';
import { FakeMemoryCurator } from '../application/fake-memory-curator';
import type { MemoryEvolutionMode } from '../domain/memory-evolution';
import { OpenAiMemoryCurator, type OpenAiMemoryCuratorClient } from './openai-memory-curator';

export type MemoryEvolutionCuratorSelection = 'disabled' | 'fake' | 'openai';

export function selectMemoryCurator(
  input: {
    readonly selection: MemoryEvolutionCuratorSelection;
    readonly nodeEnvironment: 'development' | 'test' | 'production';
    readonly mode: MemoryEvolutionMode;
    readonly apiKey?: string;
    readonly timeoutMs: number;
    readonly syntheticTest: boolean;
  },
  clientFactory: (
    apiKey: string,
    timeoutMs: number,
  ) => OpenAiMemoryCuratorClient = createOpenAiMemoryCuratorClient,
): MemoryCuratorPort {
  if (input.selection === 'disabled') return new DisabledMemoryCurator();
  if (input.selection === 'fake') {
    if (!input.syntheticTest || input.nodeEnvironment !== 'test')
      throw new Error('Invalid memory evolution curator selection: fake');
    return new FakeMemoryCurator();
  }
  if (
    input.nodeEnvironment !== 'development' ||
    (input.mode !== 'shadow' && input.mode !== 'candidate_write')
  )
    throw new Error('Invalid memory evolution curator selection: openai');
  if (input.apiKey === undefined || input.apiKey.trim() === '')
    throw new Error('Invalid memory evolution curator selection: missing_api_key');
  return new OpenAiMemoryCurator(clientFactory(input.apiKey, input.timeoutMs));
}

function createOpenAiMemoryCuratorClient(
  apiKey: string,
  timeoutMs: number,
): OpenAiMemoryCuratorClient {
  const client = new OpenAI({ apiKey, timeout: timeoutMs, maxRetries: 0 });
  return {
    create: (request) =>
      client.responses.create(
        request as unknown as OpenAI.Responses.ResponseCreateParamsNonStreaming,
      ),
  };
}
