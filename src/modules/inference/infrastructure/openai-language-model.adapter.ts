import type { ResponseCreateParamsStreaming } from 'openai/resources/responses/responses';

import type { LanguageModelInput } from '../application/language-model.port';
import { mapPreparedRequestToOpenAI } from './map-prepared-request-to-openai';
import { mapOstarConversationalLatitudeToOpenAI } from './map-ostar-conversational-latitude-to-openai';
import { mapOstarOrganicLineageToOpenAI } from './map-ostar-organic-lineage-to-openai';
import { mapOstarCanonicalLibraryToOpenAI } from './map-ostar-canonical-library-to-openai';
import { mapOstarSabioOrganismToOpenAI } from './map-ostar-sabio-organism-to-openai';
import type { LanguageModelRequest } from '../application/language-model.port';
import type { OstarContextPlan } from '../application/ostar/ostar-context-contracts';

import {
  OpenAIResponseStreamAdapter,
  type OpenAIResponsesClient,
} from './openai-response-stream.adapter';

/** Transitional private binding. Must leave the public candidate before publication. */
export class OpenAILanguageModelAdapter extends OpenAIResponseStreamAdapter<LanguageModelInput> {
  constructor(
    responses: OpenAIResponsesClient,
    model: string,
    maxOutputTokens: number,
    reasoningEffort: 'low' | 'medium' | 'high' = 'low',
    verbosity: 'low' | 'medium' | 'high' = 'low',
  ) {
    super(responses, {
      prepare(input) {
        const selectedModel =
          input.selection?.contextPolicy === 'sabio-canonical-library-v1' ||
          input.selection?.contextPolicy === 'sabio-organism-v1'
            ? 'gpt-5.6-luna'
            : (input.model ?? model);
        const requestContent = isOstarContextPlan(input.request)
          ? input.selection?.contextPolicy === 'sabio-organism-v1'
            ? mapOstarSabioOrganismToOpenAI(
                input.request,
                {
                  model: 'gpt-5.6-luna',
                  maxOutputTokens: maxOutputTokens,
                },
                input.resolvedInputImages,
              ).providerRequest
            : input.selection?.contextPolicy === 'sabio-canonical-library-v1'
              ? mapOstarCanonicalLibraryToOpenAI(
                  input.request,
                  {
                    model: 'gpt-5.6-luna',
                    maxOutputTokens: maxOutputTokens,
                    ...(input.organicLineageGuidance === undefined
                      ? {}
                      : { guidance: input.organicLineageGuidance }),
                  },
                  input.resolvedInputImages,
                ).providerRequest
              : input.organicLineageGuidance === undefined
                ? mapOstarConversationalLatitudeToOpenAI(
                    input.request,
                    {
                      model: selectedModel,
                      maxOutputTokens: maxOutputTokens,
                    },
                    input.resolvedInputImages,
                  ).providerRequest
                : mapOstarOrganicLineageToOpenAI(
                    input.request,
                    {
                      model: selectedModel,
                      maxOutputTokens: maxOutputTokens,
                      guidance: input.organicLineageGuidance,
                    },
                    input.resolvedInputImages,
                  ).providerRequest
          : mapPreparedRequestToOpenAI(input.request, input.resolvedInputImages);

        return {
          request: {
            model: selectedModel,
            input: requestContent.input as NonNullable<ResponseCreateParamsStreaming['input']>,
            ...(requestContent.instructions === undefined
              ? {}
              : { instructions: requestContent.instructions }),
            ...('prompt_cache_key' in requestContent
              ? {
                  prompt_cache_key: requestContent.prompt_cache_key,
                  prompt_cache_options: requestContent.prompt_cache_options,
                }
              : {}),
            max_output_tokens: maxOutputTokens,
            reasoning: { effort: reasoningEffort },
            text: { verbosity: verbosity },
            store: false,
            stream: true,
          },
          options: { signal: input.signal },
        };
      },
    });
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

export type { OpenAIResponsesClient } from './openai-response-stream.adapter';
