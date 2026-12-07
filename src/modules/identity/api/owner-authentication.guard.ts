import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { Environment } from '../../../config/environment';
import { BearerIdentityGuard } from './bearer-identity.guard';
import { DevelopmentIdentityGuard } from './development-identity.guard';

@Injectable()
export class OwnerAuthenticationGuard implements CanActivate {
  constructor(
    private readonly config: ConfigService<Environment, true>,
    private readonly development: DevelopmentIdentityGuard,
    private readonly bearer: BearerIdentityGuard,
  ) {}

  canActivate(context: ExecutionContext): boolean | Promise<boolean> {
    const mode = this.config.get('IDENTITY_MODE', { infer: true });
    if (mode === 'development') {
      return this.development.canActivate(context);
    }
    if (mode === 'bearer') {
      return this.bearer.canActivate(context);
    }
    throw new UnauthorizedException({
      code: 'authentication_required',
      message: 'Authentication required',
    });
  }
}
