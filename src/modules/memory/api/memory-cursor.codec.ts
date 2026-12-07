import { BadRequestException, Injectable } from '@nestjs/common';

import type { MemoryPosition } from '../application/ports/memory-repository';

interface SerializedMemoryCursor {
  createdAt: string;
  id: string;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;

@Injectable()
export class MemoryCursorCodec {
  encode(position: MemoryPosition): string {
    const value: SerializedMemoryCursor = {
      createdAt: position.createdAt.toISOString(),
      id: position.id,
    };
    return Buffer.from(JSON.stringify(value), 'utf8').toString('base64url');
  }

  decode(cursor: string | undefined): MemoryPosition | null {
    if (cursor === undefined) {
      return null;
    }
    try {
      const value: unknown = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
      if (!this.isSerializedCursor(value)) {
        throw new Error('Malformed cursor');
      }
      const createdAt = new Date(value.createdAt);
      if (Number.isNaN(createdAt.getTime())) {
        throw new Error('Malformed cursor date');
      }
      return { createdAt, id: value.id };
    } catch {
      throw new BadRequestException({ code: 'invalid_cursor', message: 'Invalid cursor' });
    }
  }

  private isSerializedCursor(value: unknown): value is SerializedMemoryCursor {
    return (
      typeof value === 'object' &&
      value !== null &&
      Object.keys(value).length === 2 &&
      'createdAt' in value &&
      typeof value.createdAt === 'string' &&
      'id' in value &&
      typeof value.id === 'string' &&
      UUID_PATTERN.test(value.id)
    );
  }
}
