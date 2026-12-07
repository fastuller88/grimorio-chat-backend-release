import OpenAI from 'openai';
import { DisabledLivingMemoryAssessor } from '../application/disabled-living-memory-assessor';
import type { LivingMemoryAssessorPort } from '../application/living-memory-assessor.port';
import type { MemoryEvolutionMode } from '../domain/memory-evolution';
import {
  OpenAiLivingMemoryAssessor,
  type OpenAiLivingMemoryAssessorClient,
} from './openai-living-memory-assessor';

export function selectLivingMemoryAssessor(
  input: {
    readonly selection: 'disabled' | 'fake' | 'openai';
    readonly nodeEnvironment: 'development' | 'test' | 'production';
    readonly mode: MemoryEvolutionMode;
    readonly apiKey?: string;
    readonly timeoutMs: number;
  },
  clientFactory: (
    apiKey: string,
    timeoutMs: number,
  ) => OpenAiLivingMemoryAssessorClient = createClient,
): LivingMemoryAssessorPort {
  if (input.selection !== 'openai') return new DisabledLivingMemoryAssessor();
  if (
    input.nodeEnvironment !== 'development' ||
    (input.mode !== 'shadow' && input.mode !== 'candidate_write')
  ) {
    throw new Error('Invalid living memory assessor selection: openai');
  }
  if (input.apiKey === undefined || input.apiKey.trim() === '') {
    throw new Error('Invalid living memory assessor selection: missing_api_key');
  }
  return new OpenAiLivingMemoryAssessor(clientFactory(input.apiKey, input.timeoutMs));
}

function createClient(apiKey: string, timeoutMs: number): OpenAiLivingMemoryAssessorClient {
  const client = new OpenAI({ apiKey, timeout: timeoutMs, maxRetries: 0 });
  return {
    create: (request) =>
      client.responses.create(
        request as unknown as OpenAI.Responses.ResponseCreateParamsNonStreaming,
      ),
  };
}
