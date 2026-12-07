import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import {
  CLERK_SESSION_TOKEN_VERIFIER,
  type ClerkSessionTokenVerifier,
} from '../application/clerk-session-token-verifier';
import type { AuthenticatedRequest } from './authenticated-user';

@Injectable()
export class BearerIdentityGuard implements CanActivate {
  constructor(
    @Inject(CLERK_SESSION_TOKEN_VERIFIER)
    private readonly verifier: ClerkSessionTokenVerifier,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = readBearerToken(request.headers.authorization);
    if (token === null) {
      throw authenticationRequired();
    }
    try {
      request.authenticatedUser = await this.verifier.verify(token);
      return true;
    } catch {
      throw invalidSession();
    }
  }
}

function readBearerToken(value: string | undefined): string | null {
  const match = /^Bearer ([A-Za-z0-9._~-]+)$/u.exec(value ?? '');
  return match?.[1] ?? null;
}

function authenticationRequired(): UnauthorizedException {
  return new UnauthorizedException({
    code: 'authentication_required',
    message: 'Authentication required',
  });
}

function invalidSession(): UnauthorizedException {
  return new UnauthorizedException({
    code: 'invalid_or_expired_session',
    message: 'Invalid or expired session',
  });
}
