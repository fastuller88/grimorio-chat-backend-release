import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { OpenAPIObject } from '@nestjs/swagger';

export function createOpenApiDocument(app: INestApplication): OpenAPIObject {
  const configuration = new DocumentBuilder()
    .setTitle('Grimorio API')
    .setDescription('Client-agnostic conversational backend API.')
    .setVersion('1.0')
    .addServer('http://localhost:3000', 'Local development')
    .addBearerAuth()
    .build();

  return SwaggerModule.createDocument(app, configuration, {
    operationIdFactory: (_controllerKey: string, methodKey: string) => methodKey,
  });
}
