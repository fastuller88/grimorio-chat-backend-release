import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

import type { AuthenticatedUserContext } from '../application/authenticated-user-context';

export interface AuthenticatedRequest extends Request {
  authenticatedUser?: AuthenticatedUserContext;
}

export const AuthenticatedUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedUserContext => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (request.authenticatedUser === undefined) {
      throw new Error('Authenticated user context is missing');
    }
    return request.authenticatedUser;
  },
);
