import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

import type { AuthenticatedCuratorContext } from '../application/authenticated-curator-context';

export interface CuratorRequest extends Request {
  authenticatedCurator?: AuthenticatedCuratorContext;
}

export const AuthenticatedCurator = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedCuratorContext => {
    const request = context.switchToHttp().getRequest<CuratorRequest>();
    if (request.authenticatedCurator === undefined) {
      throw new Error('Authenticated curator context is missing');
    }
    return request.authenticatedCurator;
  },
);
