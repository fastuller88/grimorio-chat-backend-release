import { randomUUID } from 'node:crypto';

const requestIdPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

export function resolveRequestId(value: string | string[] | undefined): string {
  const candidate = Array.isArray(value) ? value[0] : value;
  return candidate !== undefined && requestIdPattern.test(candidate) ? candidate : randomUUID();
}
