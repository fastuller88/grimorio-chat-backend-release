import { Module } from '@nestjs/common';

import { CLERK_SESSION_TOKEN_VERIFIER } from './application/clerk-session-token-verifier';
import { DevelopmentIdentityGuard } from './api/development-identity.guard';
import { DevelopmentCuratorGuard } from './api/development-curator.guard';
import { BearerIdentityGuard } from './api/bearer-identity.guard';
import { OwnerAuthenticationGuard } from './api/owner-authentication.guard';
import { ClerkSessionTokenVerifierAdapter } from './infrastructure/clerk-session-token-verifier.adapter';

@Module({
  providers: [
    DevelopmentIdentityGuard,
    DevelopmentCuratorGuard,
    ClerkSessionTokenVerifierAdapter,
    { provide: CLERK_SESSION_TOKEN_VERIFIER, useExisting: ClerkSessionTokenVerifierAdapter },
    BearerIdentityGuard,
    OwnerAuthenticationGuard,
  ],
  exports: [
    DevelopmentIdentityGuard,
    DevelopmentCuratorGuard,
    BearerIdentityGuard,
    OwnerAuthenticationGuard,
  ],
})
export class IdentityModule {}
