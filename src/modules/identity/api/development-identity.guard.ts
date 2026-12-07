import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { Environment } from '../../../config/environment';
import type { AuthenticatedRequest } from './authenticated-user';

const OWNER_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/u;

@Injectable()
export class DevelopmentIdentityGuard implements CanActivate {
  constructor(private readonly config: ConfigService<Environment, true>) {}

  canActivate(context: ExecutionContext): boolean {
    if (this.config.get('IDENTITY_MODE', { infer: true }) !== 'development') {
      throw new UnauthorizedException();
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const value = request.headers['x-grimorio-owner-id'];
    if (typeof value !== 'string' || !OWNER_ID_PATTERN.test(value)) {
      throw new UnauthorizedException();
    }

    request.authenticatedUser = { ownerId: value };
    return true;
  }
}
