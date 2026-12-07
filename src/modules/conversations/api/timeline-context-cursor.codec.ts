import { BadRequestException, Injectable } from '@nestjs/common';
import type { TimelineContextCursor } from '../application/get-timeline-context.use-case';

@Injectable()
export class TimelineContextCursorCodec {
  encode(cursor: TimelineContextCursor): string {
    return Buffer.from(
      JSON.stringify({
        anchorId: cursor.anchorId,
        direction: cursor.direction,
        createdAt: cursor.position.createdAt.toISOString(),
        id: cursor.position.id,
      }),
      'utf8',
    ).toString('base64url');
  }

  decode(value: string | undefined): TimelineContextCursor | null {
    if (value === undefined) return null;
    try {
      const cursor: unknown = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'));
      if (
        typeof cursor !== 'object' ||
        cursor === null ||
        !('anchorId' in cursor) ||
        !('direction' in cursor) ||
        !('createdAt' in cursor) ||
        !('id' in cursor) ||
        typeof cursor.anchorId !== 'string' ||
        (cursor.direction !== 'older' && cursor.direction !== 'newer') ||
        typeof cursor.createdAt !== 'string' ||
        typeof cursor.id !== 'string'
      )
        throw new Error();
      const createdAt = new Date(cursor.createdAt);
      if (Number.isNaN(createdAt.getTime())) throw new Error();
      return {
        anchorId: cursor.anchorId,
        direction: cursor.direction,
        position: { createdAt, id: cursor.id },
      };
    } catch {
      throw new BadRequestException({ code: 'invalid_cursor', message: 'Invalid cursor' });
    }
  }
}
