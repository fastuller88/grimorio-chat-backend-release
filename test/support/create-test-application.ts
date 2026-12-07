import type { INestApplication, Type } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { MongoDBContainer, type StartedMongoDBContainer } from '@testcontainers/mongodb';
import type { Express } from 'express';
import type { Connection } from 'mongoose';

import { configureApplication } from '../../src/bootstrap/configure-application';

export interface TestApplication {
  app: INestApplication;
  httpServer: Express;
  mongodb: StartedMongoDBContainer;
}

export async function createTestApplication(
  controllers: Type<unknown>[] = [],
  options: { nodeEnv?: 'development' | 'test'; corsAllowedOrigins?: string[] } = {},
): Promise<TestApplication> {
  const mongodb = await new MongoDBContainer('mongo:8.0.12').start();
  process.env.NODE_ENV = options.nodeEnv ?? 'test';
  process.env.MONGODB_URI = `${mongodb.getConnectionString()}?directConnection=true`;
  process.env.LOG_LEVEL = 'silent';
  process.env.SWAGGER_ENABLED = 'false';
  process.env.IDENTITY_MODE = 'development';
  process.env.CORS_ALLOWED_ORIGINS = options.corsAllowedOrigins?.join(',') ?? '';
  process.env.CURATOR_MODE = 'development';
  process.env.INFERENCE_MODE = 'deterministic';
  process.env.SABIO_RUNTIME_PROFILE = 'sabio-deterministic-test-v1';
  process.env.TEMPORARY_MEDIA_MODE = process.env.NODE_ENV === 'test' ? 'fake' : 'disabled';
  process.env.OPENAI_API_KEY = 'replace-me';
  process.env.OPENAI_MODEL = 'gpt-5.6-luna';
  process.env.OPENAI_ALLOWED_MODELS =
    'gpt-5.6-luna,gpt-5.6-terra,gpt-5.6-sol,gpt-5-mini,gpt-5-nano';

  const { AppModule } = await import('../../src/app.module');
  const module = await Test.createTestingModule({ imports: [AppModule], controllers }).compile();
  const app = module.createNestApplication();
  configureApplication(app);
  await app.init();
  const connection = app.get<Connection>(getConnectionToken());
  await connection.asPromise();

  const httpServer: Express = app.getHttpServer() as Express;
  return { app, httpServer, mongodb };
}

export async function closeTestApplication(testApplication: TestApplication): Promise<void> {
  await testApplication.app.close();
  await testApplication.mongodb.stop();
}
