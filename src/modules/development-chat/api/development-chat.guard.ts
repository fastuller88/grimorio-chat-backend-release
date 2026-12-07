import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { Environment } from '../../../config/environment';

@Injectable()
export class DevelopmentChatGuard implements CanActivate {
  constructor(private readonly config: ConfigService<Environment, true>) {}

  canActivate(context: ExecutionContext): boolean {
    void context;
    const isDevelopment = this.config.get('NODE_ENV', { infer: true }) === 'development';
    const hasDevelopmentIdentity =
      this.config.get('IDENTITY_MODE', { infer: true }) === 'development';
    if (!isDevelopment || !hasDevelopmentIdentity) {
      throw new NotFoundException();
    }
    return true;
  }
}
