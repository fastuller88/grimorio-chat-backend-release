import { BadRequestException, Injectable } from '@nestjs/common';
import type { SavedResponsePosition } from '../application/ports/saved-response-repository';

@Injectable()
export class SavedResponseCursorCodec {
  encode(position: SavedResponsePosition): string {
    return Buffer.from(
      JSON.stringify({ savedAt: position.savedAt.toISOString(), responseId: position.responseId }),
      'utf8',
    ).toString('base64url');
  }

  decode(cursor: string | undefined): SavedResponsePosition | null {
    if (cursor === undefined) return null;
    try {
      const value: unknown = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
      if (
        typeof value !== 'object' ||
        value === null ||
        Object.keys(value).length !== 2 ||
        !('savedAt' in value) ||
        !('responseId' in value) ||
        typeof value.savedAt !== 'string' ||
        typeof value.responseId !== 'string'
      )
        throw new Error();
      const savedAt = new Date(value.savedAt);
      if (Number.isNaN(savedAt.getTime())) throw new Error();
      return { savedAt, responseId: value.responseId };
    } catch {
      throw new BadRequestException({ code: 'invalid_cursor', message: 'Invalid cursor' });
    }
  }
}
