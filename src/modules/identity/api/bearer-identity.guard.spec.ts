import type { ExecutionContext } from '@nestjs/common';

import type { ClerkSessionTokenVerifier } from '../application/clerk-session-token-verifier';
import { BearerIdentityGuard } from './bearer-identity.guard';

describe('BearerIdentityGuard', () => {
  it('attaches the verified Clerk subject as the authenticated owner', async () => {
    const verifier: ClerkSessionTokenVerifier = {
      verify: jest.fn().mockResolvedValue({ ownerId: 'user_clerk_123' }),
    };
    const request = { headers: { authorization: 'Bearer signed.session.token' } };
    const guard = new BearerIdentityGuard(verifier);

    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
    expect(verifier.verify).toHaveBeenCalledWith('signed.session.token');
    expect(request).toMatchObject({ authenticatedUser: { ownerId: 'user_clerk_123' } });
  });

  it('rejects a missing or malformed authorization header without calling Clerk', async () => {
    const verifier: ClerkSessionTokenVerifier = { verify: jest.fn() };
    const guard = new BearerIdentityGuard(verifier);

    await expect(guard.canActivate(contextFor({ headers: {} }))).rejects.toMatchObject({
      response: { code: 'authentication_required' },
    });
    expect(verifier.verify).not.toHaveBeenCalled();
  });

  it('maps rejected Clerk sessions to the public invalid-session response', async () => {
    const verifier: ClerkSessionTokenVerifier = {
      verify: jest.fn().mockRejectedValue(new Error()),
    };
    const guard = new BearerIdentityGuard(verifier);

    await expect(
      guard.canActivate(contextFor({ headers: { authorization: 'Bearer rejected.token' } })),
    ).rejects.toMatchObject({
      response: { code: 'invalid_or_expired_session' },
    });
  });
});

function contextFor(request: {
  headers: Record<string, string>;
  authenticatedUser?: unknown;
}): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
  } as ExecutionContext;
}
