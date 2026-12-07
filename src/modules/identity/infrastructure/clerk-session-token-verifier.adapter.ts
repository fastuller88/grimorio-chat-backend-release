import { verifyToken } from '@clerk/backend';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { Environment } from '../../../config/environment';
import type { ClerkSessionTokenVerifier } from '../application/clerk-session-token-verifier';

@Injectable()
export class ClerkSessionTokenVerifierAdapter implements ClerkSessionTokenVerifier {
  constructor(private readonly config: ConfigService<Environment, true>) {}

  async verify(token: string): Promise<{ ownerId: string }> {
    const secretKey = this.config.get('CLERK_SECRET_KEY', { infer: true });
    if (secretKey === undefined) {
      throw new Error('Missing Clerk secret key');
    }
    const jwtKey = this.config.get('CLERK_JWT_KEY', { infer: true });
    const claims: unknown = await verifyToken(token, {
      secretKey,
      ...(jwtKey === undefined ? {} : { jwtKey }),
    });
    if (!hasOwnerId(claims)) {
      throw new Error('Invalid Clerk subject');
    }
    return { ownerId: claims.sub };
  }
}

function isOwnerId(value: string): boolean {
  return /^[A-Za-z0-9_-]{1,128}$/u.test(value);
}

function hasOwnerId(value: unknown): value is { sub: string } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'sub' in value &&
    typeof value.sub === 'string' &&
    isOwnerId(value.sub)
  );
}
