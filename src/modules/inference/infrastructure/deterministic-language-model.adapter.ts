import { Injectable } from '@nestjs/common';
import { setTimeout as delay } from 'node:timers/promises';

import type {
  LanguageModelInput,
  LanguageModelPort,
  LanguageModelStreamEvent,
} from '../application/language-model.port';
import { estimateTextTokens } from '../application/estimate-text-tokens';
import type { LanguageModelRequest } from '../application/language-model.port';
import type { OstarContextPlan } from '../application/ostar/ostar-context-contracts';

@Injectable()
export class DeterministicLanguageModelAdapter implements LanguageModelPort {
  async *streamResponse(input: LanguageModelInput): AsyncIterable<LanguageModelStreamEvent> {
    const request = input.request;
    const currentMessage = isOstarContextPlan(request)
      ? (() => {
          if (request.generationGate.status !== 'open') {
            throw new Error('O* generation gate is blocked');
          }
          return {
            role: request.currentMessage.role,
            source: 'current_user' as const,
            content: request.currentMessage.content,
          };
        })()
      : request.messages.at(-1);
    if (currentMessage?.source !== 'current_user' || currentMessage.role !== 'user') {
      throw new Error('Prepared request must end with the current user message');
    }
    const target =
      currentMessage.content.length > 0
        ? currentMessage.content
        : input.resolvedInputImages?.length === 1
          ? 'image input'
          : null;
    if (target === null) {
      throw new Error('Prepared request must contain text or one image');
    }
    const chunks = ['Deterministic assistant response', ' to: ', target];
    const output = chunks.join('');
    for (const chunk of chunks) {
      await delay(10, undefined, { signal: input.signal });
      yield { type: 'text_delta', delta: chunk };
    }
    const inputTokenCount = request.diagnostics.estimatedTokensByLayer.total;
    const outputTokenCount = estimateTextTokens(output);
    yield {
      type: 'completed',
      metadata: {
        model: 'deterministic-v1',
        inputTokenCount,
        outputTokenCount,
        totalTokenCount: inputTokenCount + outputTokenCount,
      },
    };
  }
}

function isOstarContextPlan(request: LanguageModelRequest): request is OstarContextPlan {
  return (
    'candidate' in request &&
    (request.candidate.id === 'sabio-ostar-context-v1' ||
      request.candidate.id === 'sabio-canonical-library-v1' ||
      request.candidate.id === 'sabio-organism-v1')
  );
}
