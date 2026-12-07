import { loadDefinitionFromEnvironment } from '../definition-contract/load-definition';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { NestFactory } from '@nestjs/core';
import type { OpenAPIObject } from '@nestjs/swagger';
import { format, resolveConfig } from 'prettier';
import { stringify } from 'yaml';

import { configureApplication } from '../bootstrap/configure-application';
import { createOpenApiDocument } from './create-openapi-document';

async function generate(): Promise<void> {
  process.env.NODE_ENV = 'test';
  const uri = process.env.OPENAPI_MONGODB_URI;
  if (uri === undefined || !/^mongodb(?:\+srv)?:\/\//u.test(uri)) {
    throw new Error('Explicit isolated OpenAPI MongoDB URI is required');
  }
  process.env.MONGODB_URI = uri;
  process.env.LOG_LEVEL = 'silent';
  process.env.SWAGGER_ENABLED = 'false';
  process.env.IDENTITY_MODE = 'development';
  process.env.CURATOR_MODE = 'development';
  process.env.INFERENCE_MODE = 'deterministic';
  process.env.SABIO_RUNTIME_PROFILE = 'sabio-deterministic-test-v1';
  process.env.TEMPORARY_MEDIA_MODE = 'fake';
  loadDefinitionFromEnvironment();
  const { AppModule } = await import('../app.module');
  const app = await NestFactory.create(AppModule, { logger: false });
  configureApplication(app);
  const document = toOpenApi311(createOpenApiDocument(app));
  const artifactsDirectory = join(process.cwd(), 'artifacts');
  await mkdir(artifactsDirectory, { recursive: true });
  await writeFile(
    join(artifactsDirectory, 'openapi.json'),
    `${JSON.stringify(document, null, 2)}\n`,
  );
  const openApiPath = join(process.cwd(), 'openapi.yaml');
  const prettierConfig = await resolveConfig(openApiPath);
  const yaml = await format(stringify(document, { lineWidth: 100 }), {
    ...prettierConfig,
    parser: 'yaml',
  });
  await writeFile(openApiPath, yaml);
  await app.close();
}

function toOpenApi311(document: OpenAPIObject): OpenAPIObject {
  return normalizeNullable({ ...document, openapi: '3.1.1' }) as OpenAPIObject;
}

function normalizeNullable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalizeNullable);
  if (typeof value !== 'object' || value === null) return value;
  const record = Object.fromEntries(
    Object.entries(value).map(([key, child]) => [key, normalizeNullable(child)]),
  );
  if (record.nullable !== true) return record;
  delete record.nullable;
  return { anyOf: [record, { type: 'null' }] };
}

generate().catch(() => {
  process.stderr.write('OpenAPI generation failed.\n');
  process.exitCode = 1;
});
