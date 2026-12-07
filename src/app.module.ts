import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { LoggerModule } from 'nestjs-pino';

import type { Environment } from './config/environment';
import { validateEnvironment } from './config/validate-environment';
import { ConversationsModule } from './modules/conversations/conversations.module';
import { DevelopmentChatModule } from './modules/development-chat/development-chat.module';
import { HealthModule } from './modules/health/health.module';
import { GrimorioModule } from './modules/grimorio/grimorio.module';
import { MemoryModule } from './modules/memory/memory.module';
import { AssistantInferenceModule } from './modules/assistant-inference/assistant-inference.module';
import { TemporaryMediaModule } from './modules/temporary-media/temporary-media.module';
import { resolveRequestId } from './shared/api/request-id';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      envFilePath: ['.env.local', '.env'],
      validate: validateEnvironment,
    }),
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.LOG_LEVEL ?? 'info',
        redact: {
          paths: [
            'req.headers.authorization',
            'req.headers.cookie',
            'req.headers.x-grimorio-owner-id',
            'req.headers.x-grimorio-curator-id',
            'req.body',
            'res.headers["set-cookie"]',
          ],
          censor: '[REDACTED]',
        },
        genReqId: (request, response) => {
          const requestId = resolveRequestId(request.headers['x-request-id']);
          response.setHeader('X-Request-Id', requestId);
          return requestId;
        },
      },
    }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Environment, true>) => ({
        uri: config.get('MONGODB_URI', { infer: true }),
        lazyConnection: true,
        serverSelectionTimeoutMS: 2_000,
        autoIndex: config.get('NODE_ENV', { infer: true }) !== 'production',
      }),
    }),
    HealthModule,
    GrimorioModule,
    ConversationsModule,
    MemoryModule,
    AssistantInferenceModule,
    TemporaryMediaModule,
    DevelopmentChatModule,
  ],
})
export class AppModule {}
