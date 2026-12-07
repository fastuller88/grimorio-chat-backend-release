import {
  ASSISTANT_DEFINITION_PACKAGE,
  type AssistantDefinitionPackage,
} from '../../shared/application/assistant-definition-package';
import { bundledAssistantDefinition } from '../../shared/infrastructure/bundled-assistant-definition';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import OpenAI from 'openai';
import type { ResponseCreateParamsNonStreaming } from 'openai/resources/responses/responses';

import type { Environment } from '../../config/environment';
import {
  MODEL_REQUEST_PREPARER,
  type ModelRequestPreparer,
} from './application/model-request-preparer';
import {
  LANGUAGE_MODEL_CATALOG,
  LANGUAGE_MODEL_PORT,
  type LanguageModelPort,
} from './application/language-model.port';
import {
  CANONICAL_LIBRARY_CONTEXT_SELECTOR,
  OSTAR_ORDINARY_CONTEXT_SELECTOR,
  type ContextSelectorPort,
} from './application/ostar/context-selector.port';
import type { OstarOrdinaryContextSelector } from './application/ostar/ostar-context-contracts';
import { StaticOstarOrdinaryContextSelector } from './application/ostar/prepare-ostar-context';
import { ProviderNeutralOstarContextSelector } from './application/ostar/provider-neutral-ostar-context-selector';
import { DeterministicLanguageModelAdapter } from './infrastructure/deterministic-language-model.adapter';
import { OpenAIContextSelectorAdapter } from './infrastructure/openai-context-selector.adapter';
import { OpenAILanguageModelAdapter } from './infrastructure/openai-language-model.adapter';
import { SelectableLanguageModelAdapter } from './infrastructure/selectable-language-model.adapter';
import {
  CONTINUITY_CHAPTER_GENERATOR,
  type ContinuityChapterGeneratorPort,
} from './application/continuity-chapter-generator.port';
import {
  OpenAIContinuityChapterGeneratorAdapter,
  UnavailableContinuityChapterGenerator,
} from './infrastructure/openai-continuity-chapter-generator.adapter';
import { ORGANIC_LINEAGE_STORE } from './application/lineage/organic-lineage-laboratory.store';
import {
  OrganicLineageDispositionDocument,
  OrganicLineageDispositionSchema,
  OrganicLineageObservationDocument,
  OrganicLineageObservationSchema,
} from './infrastructure/persistence/organic-lineage.schema';
import { MongooseOrganicLineageStore } from './infrastructure/persistence/mongoose-organic-lineage.store';
import {
  ORGANIC_LINEAGE_OBSERVER,
  type OrganicLineageObserverPort,
} from './application/lineage/organic-lineage-observer.port';
import {
  OpenAIOrganicLineageObserver,
  UnavailableOrganicLineageObserver,
} from './infrastructure/openai-organic-lineage-observer';
import {
  SABIO_RUNTIME_PROFILE,
  type SabioRuntimeProfile,
} from './application/sabio-runtime-profile';
import { SabioRuntimeProfileReporter } from './infrastructure/system/sabio-runtime-profile-reporter';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: OrganicLineageDispositionDocument.name, schema: OrganicLineageDispositionSchema },
      { name: OrganicLineageObservationDocument.name, schema: OrganicLineageObservationSchema },
    ]),
  ],
  providers: [
    { provide: ASSISTANT_DEFINITION_PACKAGE, useValue: bundledAssistantDefinition },
    {
      provide: SABIO_RUNTIME_PROFILE,
      inject: [ConfigService, ASSISTANT_DEFINITION_PACKAGE],
      useFactory: (
        config: ConfigService<Environment, true>,
        definition: AssistantDefinitionPackage,
      ): SabioRuntimeProfile =>
        definition.resolveProfile(config.get('SABIO_RUNTIME_PROFILE', { infer: true }), {
          maxMessages: config.get('SABIO_CANONICAL_HISTORY_MAX_MESSAGES', { infer: true }),
          maxEstimatedTokens: config.get('SABIO_CANONICAL_HISTORY_MAX_ESTIMATED_TOKENS', {
            infer: true,
          }),
        }),
    },
    SabioRuntimeProfileReporter,
    { provide: ORGANIC_LINEAGE_STORE, useClass: MongooseOrganicLineageStore },
    {
      provide: ORGANIC_LINEAGE_OBSERVER,
      inject: [ConfigService, SABIO_RUNTIME_PROFILE],
      useFactory: (
        config: ConfigService<Environment, true>,
        profile: SabioRuntimeProfile,
      ): OrganicLineageObserverPort => {
        if (profile.lineage.mode === 'disabled') return new UnavailableOrganicLineageObserver();
        const apiKey = config.get('OPENAI_API_KEY', { infer: true });
        if (!isUsableApiKey(apiKey)) return new UnavailableOrganicLineageObserver();
        const client = new OpenAI({
          apiKey,
          timeout: config.get('OPENAI_TIMEOUT_MS', { infer: true }),
          maxRetries: 0,
        });
        return new OpenAIOrganicLineageObserver(
          {
            create: async (body) => {
              const response = await client.responses.create(
                body as unknown as ResponseCreateParamsNonStreaming,
              );
              return { output_text: response.output_text };
            },
          },
          profile.lineage.model,
        );
      },
    },
    {
      provide: MODEL_REQUEST_PREPARER,
      inject: [ConfigService, ASSISTANT_DEFINITION_PACKAGE],
      useFactory: (
        config: ConfigService<Environment, true>,
        definition: AssistantDefinitionPackage,
      ): ModelRequestPreparer =>
        definition.createRequestPreparer(config.get('INFERENCE_CONTEXT_POLICY', { infer: true })),
    },
    {
      provide: LANGUAGE_MODEL_PORT,
      inject: [ConfigService, SABIO_RUNTIME_PROFILE],
      useFactory: (
        config: ConfigService<Environment, true>,
        profile: SabioRuntimeProfile,
      ): LanguageModelPort => {
        const model = profile.generator.model;
        const apiKey = config.get('OPENAI_API_KEY', { infer: true });
        const openAI = isUsableApiKey(apiKey) ? createOpenAIAdapter(config, apiKey, profile) : null;
        return new SelectableLanguageModelAdapter(
          { mode: profile.generator.mode, model },
          config.get('OPENAI_ALLOWED_MODELS', { infer: true }),
          new DeterministicLanguageModelAdapter(),
          openAI,
        );
      },
    },
    {
      provide: OSTAR_ORDINARY_CONTEXT_SELECTOR,
      inject: [ConfigService, SABIO_RUNTIME_PROFILE],
      useFactory: (
        config: ConfigService<Environment, true>,
        profile: SabioRuntimeProfile,
      ): OstarOrdinaryContextSelector => {
        if (profile.context.selector.mode !== 'openai') {
          return new StaticOstarOrdinaryContextSelector({});
        }
        const apiKey = config.get('OPENAI_API_KEY', { infer: true });
        if (!isUsableApiKey(apiKey)) {
          throw new Error('O* context selector requires a usable OpenAI API key');
        }
        const client = new OpenAI({
          apiKey,
          timeout: config.get('OPENAI_TIMEOUT_MS', { infer: true }),
          maxRetries: 0,
        });
        const responses = {
          create: async (body: Readonly<Record<string, unknown>>) => {
            const response = await client.responses.create(
              body as unknown as ResponseCreateParamsNonStreaming,
            );
            return {
              output_text: response.output_text,
              refused: response.output.some(
                (item) =>
                  item.type === 'message' &&
                  item.content.some((content) => content.type === 'refusal'),
              ),
            };
          },
        };
        const primaryModel = profile.context.selector.primaryModel;
        const fallbackModel = profile.context.selector.fallbackModel;
        return new ProviderNeutralOstarContextSelector(
          selectorAdapter(responses, primaryModel),
          selectorAdapter(responses, fallbackModel),
          primaryModel,
          fallbackModel,
        );
      },
    },
    {
      provide: CANONICAL_LIBRARY_CONTEXT_SELECTOR,
      inject: [ConfigService, SABIO_RUNTIME_PROFILE],
      useFactory: (
        config: ConfigService<Environment, true>,
        profile: SabioRuntimeProfile,
      ): OstarOrdinaryContextSelector => {
        if (profile.id === 'sabio-organism-v1') {
          return new StaticOstarOrdinaryContextSelector({});
        }
        const apiKey = config.get('OPENAI_API_KEY', { infer: true });
        if (!isUsableApiKey(apiKey)) return new StaticOstarOrdinaryContextSelector({});
        const client = new OpenAI({
          apiKey,
          timeout: config.get('OPENAI_TIMEOUT_MS', { infer: true }),
          maxRetries: 0,
        });
        const responses = {
          create: async (body: Readonly<Record<string, unknown>>) => {
            const response = await client.responses.create(
              body as unknown as ResponseCreateParamsNonStreaming,
            );
            return {
              output_text: response.output_text,
              refused: response.output.some(
                (item) =>
                  item.type === 'message' &&
                  item.content.some((content) => content.type === 'refusal'),
              ),
            };
          },
        };
        const model = 'gpt-5.6-luna';
        return new ProviderNeutralOstarContextSelector(
          selectorAdapter(responses, model, 'canonical-library-v2'),
          selectorAdapter(responses, model, 'canonical-library-v2'),
          model,
          model,
          false,
        );
      },
    },
    {
      provide: CONTINUITY_CHAPTER_GENERATOR,
      inject: [ConfigService, SABIO_RUNTIME_PROFILE],
      useFactory: (
        config: ConfigService<Environment, true>,
        profile: SabioRuntimeProfile,
      ): ContinuityChapterGeneratorPort => {
        if (profile.continuity.mode === 'disabled') {
          return new UnavailableContinuityChapterGenerator();
        }
        const apiKey = config.get('OPENAI_API_KEY', { infer: true });
        if (!isUsableApiKey(apiKey)) return new UnavailableContinuityChapterGenerator();
        const client = new OpenAI({
          apiKey,
          timeout: config.get('OPENAI_TIMEOUT_MS', { infer: true }),
          maxRetries: 0,
        });
        return new OpenAIContinuityChapterGeneratorAdapter({
          create: async (body) => {
            const response = await client.responses.create(
              body as unknown as ResponseCreateParamsNonStreaming,
            );
            return {
              output_text: response.output_text,
              model: response.model,
              ...(response.status === undefined ? {} : { status: response.status }),
              refused: response.output.some(
                (item) =>
                  item.type === 'message' &&
                  item.content.some((content) => content.type === 'refusal'),
              ),
            };
          },
        });
      },
    },
    { provide: LANGUAGE_MODEL_CATALOG, useExisting: LANGUAGE_MODEL_PORT },
  ],
  exports: [
    LANGUAGE_MODEL_PORT,
    LANGUAGE_MODEL_CATALOG,
    MODEL_REQUEST_PREPARER,
    OSTAR_ORDINARY_CONTEXT_SELECTOR,
    CANONICAL_LIBRARY_CONTEXT_SELECTOR,
    CONTINUITY_CHAPTER_GENERATOR,
    ORGANIC_LINEAGE_STORE,
    ORGANIC_LINEAGE_OBSERVER,
    SABIO_RUNTIME_PROFILE,
  ],
})
export class InferenceModule {}

function createOpenAIAdapter(
  config: ConfigService<Environment, true>,
  apiKey: string,
  profile: SabioRuntimeProfile,
): OpenAILanguageModelAdapter {
  const client = new OpenAI({
    apiKey,
    timeout: config.get('OPENAI_TIMEOUT_MS', { infer: true }),
    maxRetries: profile.generator.maxRetries,
  });
  return new OpenAILanguageModelAdapter(
    { create: async (body, options) => client.responses.create(body, options) },
    profile.generator.model,
    profile.generator.maxOutputTokens,
    profile.generator.reasoningEffort,
    profile.generator.verbosity,
  );
}

function isUsableApiKey(apiKey: string | undefined): apiKey is string {
  return (
    apiKey !== undefined &&
    apiKey.trim().length > 0 &&
    !/^(change-?me|replace-?me|your[_-]?openai[_-]?api[_-]?key)$/iu.test(apiKey.trim())
  );
}

function selectorAdapter(
  responses: ConstructorParameters<typeof OpenAIContextSelectorAdapter>[0],
  model: string,
  selectionPolicy: ConstructorParameters<typeof OpenAIContextSelectorAdapter>[2] = 'ordinary',
): ContextSelectorPort {
  return new OpenAIContextSelectorAdapter(responses, model, selectionPolicy);
}
