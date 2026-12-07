import 'reflect-metadata';

import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';

import { loadDefinitionFromEnvironment } from './definition-contract/load-definition';
import { configureApplication } from './bootstrap/configure-application';
import type { Environment } from './config/environment';
import { configureOpenApi } from './openapi/configure-openapi';

async function bootstrap(): Promise<void> {
  loadDefinitionFromEnvironment();
  const { AppModule } = await import('./app.module');
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  configureApplication(app);
  const config = app.get(ConfigService<Environment, true>);

  if (config.get('SWAGGER_ENABLED', { infer: true })) {
    configureOpenApi(app);
  }

  await app.listen(config.get('PORT', { infer: true }), '0.0.0.0');
}

bootstrap().catch(() => {
  process.stderr.write('Grimorio failed to start.\n');
  process.exitCode = 1;
});
