import 'reflect-metadata';

import { NestFactory } from '@nestjs/core';
import { getConnectionToken } from '@nestjs/mongoose';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Connection } from 'mongoose';

import { loadDefinitionFromEnvironment } from '../definition-contract/load-definition';
import {
  assertConversationFixtureEnvironment,
  cleanConversationFixtures,
  type ConversationFixtureDocument,
  loadConversationFixtures,
} from './conversation-fixtures';

async function main(): Promise<void> {
  const [operation, confirmationFlag, confirmation] = process.argv.slice(2);
  if (!['load', 'clean'].includes(operation ?? '')) {
    throw new Error('Usage: conversation-fixtures <load|clean> --confirm-synthetic-fixtures YES');
  }
  if (confirmationFlag !== '--confirm-synthetic-fixtures') {
    throw new Error('Missing --confirm-synthetic-fixtures');
  }
  assertConversationFixtureEnvironment(process.env.NODE_ENV, confirmation);
  loadDefinitionFromEnvironment();
  const { AppModule } = await import('../app.module');
  const app = await NestFactory.createApplicationContext(AppModule, { logger: false });
  try {
    const connection = app.get<Connection>(getConnectionToken());
    await connection.asPromise();
    const report =
      operation === 'load'
        ? await loadConversationFixtures(connection, readFixture())
        : await cleanConversationFixtures(connection);
    process.stdout.write(
      `${operation} synthetic conversation fixtures: ${JSON.stringify(report)}\n`,
    );
  } finally {
    await app.close();
  }
}

function readFixture(): ConversationFixtureDocument {
  return JSON.parse(
    readFileSync(resolve(process.cwd(), 'test/fixtures/conversation-convivencia.v1.json'), 'utf8'),
  ) as ConversationFixtureDocument;
}

main().catch((error: unknown) => {
  process.stderr.write(
    `${error instanceof Error ? error.message : 'Conversation fixture failed'}\n`,
  );
  process.exitCode = 1;
});
