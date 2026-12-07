import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { Environment } from '../../../config/environment';
import type { CuratorRequest } from './authenticated-curator';

const CURATOR_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/u;

@Injectable()
export class DevelopmentCuratorGuard implements CanActivate {
  constructor(private readonly config: ConfigService<Environment, true>) {}

  canActivate(context: ExecutionContext): boolean {
    if (this.config.get('CURATOR_MODE', { infer: true }) !== 'development') {
      throw curatorUnauthorized();
    }
    const request = context.switchToHttp().getRequest<CuratorRequest>();
    const value = request.headers['x-grimorio-curator-id'];
    if (typeof value !== 'string' || !CURATOR_ID_PATTERN.test(value)) {
      throw curatorUnauthorized();
    }
    request.authenticatedCurator = { curatorId: value };
    return true;
  }
}

function curatorUnauthorized(): UnauthorizedException {
  return new UnauthorizedException({
    code: 'curator_authentication_required',
    message: 'Curator authentication required',
  });
}
