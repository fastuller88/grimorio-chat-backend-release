import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import OpenAI from 'openai';

import type { Environment } from '../../config/environment';
import { IdentityModule } from '../identity/identity.module';
import { TemporaryMediaController } from './api/temporary-media.controller';
import {
  InterpretImageUseCase,
  TranscribeAudioUseCase,
} from './application/process-temporary-media.use-case';
import {
  AUDIO_TRANSCRIBER,
  IMAGE_INTERPRETER,
  TEMPORARY_MEDIA_REQUEST_REPOSITORY,
  type AudioTranscriberPort,
  type ImageInterpreterPort,
  type TemporaryMediaRequestRepository,
} from './application/temporary-media.ports';
import {
  FakeTemporaryMediaAdapter,
  OpenAIAudioTranscriberAdapter,
  OpenAIImageInterpreterAdapter,
  UnavailableTemporaryMediaAdapter,
} from './infrastructure/openai-temporary-media.adapters';
import { MongooseTemporaryMediaRequestRepository } from './infrastructure/persistence/mongoose-temporary-media-request.repository';
import {
  TemporaryMediaRequestDocument,
  TemporaryMediaRequestSchema,
} from './infrastructure/persistence/temporary-media-request.schema';
import { TemporaryMediaIndexGuard } from './infrastructure/temporary-media-index.guard';

@Module({
  imports: [
    IdentityModule,
    MongooseModule.forFeature([
      { name: TemporaryMediaRequestDocument.name, schema: TemporaryMediaRequestSchema },
    ]),
  ],
  controllers: [TemporaryMediaController],
  providers: [
    TemporaryMediaIndexGuard,
    {
      provide: TEMPORARY_MEDIA_REQUEST_REPOSITORY,
      useClass: MongooseTemporaryMediaRequestRepository,
    },
    {
      provide: AUDIO_TRANSCRIBER,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Environment, true>): AudioTranscriberPort => {
        const mode = config.get('TEMPORARY_MEDIA_MODE', { infer: true });
        if (mode === 'fake') return new FakeTemporaryMediaAdapter();
        if (mode === 'disabled') return new UnavailableTemporaryMediaAdapter();
        const client = createClient(config);
        return new OpenAIAudioTranscriberAdapter(
          {
            create: (input, options) => client.audio.transcriptions.create(input, options),
          },
          config.get('OPENAI_TRANSCRIPTION_MODEL', { infer: true }),
        );
      },
    },
    {
      provide: IMAGE_INTERPRETER,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Environment, true>): ImageInterpreterPort => {
        const mode = config.get('TEMPORARY_MEDIA_MODE', { infer: true });
        if (mode === 'fake') return new FakeTemporaryMediaAdapter();
        if (mode === 'disabled') return new UnavailableTemporaryMediaAdapter();
        const client = createClient(config);
        return new OpenAIImageInterpreterAdapter(
          { create: (input, options) => client.responses.create(input, options) },
          config.get('OPENAI_VISION_MODEL', { infer: true }),
        );
      },
    },
    {
      provide: TranscribeAudioUseCase,
      inject: [TEMPORARY_MEDIA_REQUEST_REPOSITORY, ConfigService, AUDIO_TRANSCRIBER],
      useFactory: (
        repository: TemporaryMediaRequestRepository,
        config: ConfigService<Environment, true>,
        transcriber: AudioTranscriberPort,
      ) =>
        new TranscribeAudioUseCase(
          repository,
          config.get('TEMPORARY_MEDIA_RESULT_RETENTION_MS', { infer: true }),
          transcriber,
        ),
    },
    {
      provide: InterpretImageUseCase,
      inject: [TEMPORARY_MEDIA_REQUEST_REPOSITORY, ConfigService, IMAGE_INTERPRETER],
      useFactory: (
        repository: TemporaryMediaRequestRepository,
        config: ConfigService<Environment, true>,
        interpreter: ImageInterpreterPort,
      ) =>
        new InterpretImageUseCase(
          repository,
          config.get('TEMPORARY_MEDIA_RESULT_RETENTION_MS', { infer: true }),
          interpreter,
        ),
    },
  ],
})
export class TemporaryMediaModule {}

function createClient(config: ConfigService<Environment, true>): OpenAI {
  const apiKey = config.get('OPENAI_API_KEY', { infer: true });
  if (apiKey === undefined) throw new Error('Temporary media requires an OpenAI API key');
  return new OpenAI({
    apiKey,
    timeout: config.get('OPENAI_TIMEOUT_MS', { infer: true }),
    maxRetries: config.get('OPENAI_MAX_RETRIES', { infer: true }),
  });
}
