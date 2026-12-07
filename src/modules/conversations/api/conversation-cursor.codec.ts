import { BadRequestException, Injectable } from '@nestjs/common';

import type { ConversationPosition } from '../application/ports/conversation-repository';

@Injectable()
export class ConversationCursorCodec {
  encode(position: ConversationPosition): string {
    return Buffer.from(
      JSON.stringify({ updatedAt: position.updatedAt.toISOString(), id: position.id }),
      'utf8',
    ).toString('base64url');
  }

  decode(cursor: string | undefined): ConversationPosition | null {
    if (cursor === undefined) {
      return null;
    }
    try {
      const value: unknown = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
      if (
        typeof value !== 'object' ||
        value === null ||
        Object.keys(value).length !== 2 ||
        !('updatedAt' in value) ||
        !('id' in value) ||
        typeof value.updatedAt !== 'string' ||
        typeof value.id !== 'string'
      ) {
        throw new Error('Malformed cursor');
      }
      const updatedAt = new Date(value.updatedAt);
      if (Number.isNaN(updatedAt.getTime())) {
        throw new Error('Malformed cursor');
      }
      return { updatedAt, id: value.id };
    } catch {
      throw new BadRequestException({ code: 'invalid_cursor', message: 'Invalid cursor' });
    }
  }
}
