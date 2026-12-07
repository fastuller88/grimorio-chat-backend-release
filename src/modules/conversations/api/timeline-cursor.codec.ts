import { BadRequestException, Injectable } from '@nestjs/common';
import type { TimelinePosition } from '../application/ports/conversation-timeline-repository';
@Injectable()
export class TimelineCursorCodec {
  encode(position: TimelinePosition): string {
    return Buffer.from(
      JSON.stringify({ createdAt: position.createdAt.toISOString(), id: position.id }),
      'utf8',
    ).toString('base64url');
  }
  decode(cursor: string | undefined): TimelinePosition | null {
    if (cursor === undefined) return null;
    try {
      const v: unknown = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
      if (
        typeof v !== 'object' ||
        v === null ||
        !('createdAt' in v) ||
        !('id' in v) ||
        typeof v.createdAt !== 'string' ||
        typeof v.id !== 'string'
      )
        throw new Error();
      const createdAt = new Date(v.createdAt);
      if (Number.isNaN(createdAt.getTime())) throw new Error();
      return { createdAt, id: v.id };
    } catch {
      throw new BadRequestException({ code: 'invalid_cursor', message: 'Invalid cursor' });
    }
  }
}
