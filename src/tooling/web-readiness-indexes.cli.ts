import 'reflect-metadata';

import { createConnection } from 'mongoose';

import {
  ensureWebReadinessIndexes,
  inspectWebReadinessIndexes,
  WebReadinessIndexConflictError,
} from './web-readiness-indexes';

async function main(): Promise<void> {
  const [operation, confirmationFlag, confirmation] = process.argv.slice(2);
  if (operation !== 'check' && operation !== 'apply') {
    throw new Error('Usage: web-readiness-indexes <check|apply>');
  }
  if (
    operation === 'apply' &&
    (confirmationFlag !== '--confirm-index-provisioning' || confirmation !== 'YES')
  ) {
    throw new Error('Index provisioning requires explicit confirmation');
  }
  const uri = requireMongoUri(process.env.MONGODB_URI);
  const connection = createConnection(uri, {
    autoIndex: false,
    serverSelectionTimeoutMS: 5_000,
  });
  try {
    await connection.asPromise();
    const report =
      operation === 'apply'
        ? await ensureWebReadinessIndexes(connection)
        : await inspectWebReadinessIndexes(connection);
    process.stdout.write(`${JSON.stringify({ operation, ...report })}\n`);
  } finally {
    await connection.close();
  }
}

function requireMongoUri(value: string | undefined): string {
  if (value === undefined || !/^mongodb(?:\+srv)?:\/\//u.test(value)) {
    throw new Error('A valid MONGODB_URI is required');
  }
  return value;
}

main().catch((error: unknown) => {
  const message =
    error instanceof WebReadinessIndexConflictError
      ? `Index provisioning blocked by conflicting data: ${JSON.stringify(error.report)}`
      : (safeUsageMessage(error) ?? 'Web readiness index provisioning failed');
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
});

function safeUsageMessage(error: unknown): string | null {
  if (!(error instanceof Error)) return null;
  const allowed = new Set([
    'Usage: web-readiness-indexes <check|apply>',
    'Index provisioning requires explicit confirmation',
    'A valid MONGODB_URI is required',
    'Web readiness index verification failed',
  ]);
  return allowed.has(error.message) ? error.message : null;
}
