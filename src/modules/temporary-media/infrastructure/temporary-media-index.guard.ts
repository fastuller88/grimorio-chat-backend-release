import { Injectable, type OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import type { Environment } from '../../../config/environment';
import {
  TEMPORARY_MEDIA_EXPIRY_INDEX_NAME,
  TEMPORARY_MEDIA_IDEMPOTENCY_INDEX_NAME,
  TemporaryMediaRequestDocument,
} from './persistence/temporary-media-request.schema';

@Injectable()
export class TemporaryMediaIndexGuard implements OnApplicationBootstrap {
  constructor(
    private readonly config: ConfigService<Environment, true>,
    @InjectModel(TemporaryMediaRequestDocument.name)
    private readonly requests: Model<TemporaryMediaRequestDocument>,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (this.config.get('NODE_ENV', { infer: true }) !== 'production') {
      await this.requests.init();
      return;
    }
    const indexes = await this.requests.collection.indexes();
    const names = indexes.flatMap(({ name }) => (name === undefined ? [] : [name]));
    if (
      !names.includes(TEMPORARY_MEDIA_IDEMPOTENCY_INDEX_NAME) ||
      !names.includes(TEMPORARY_MEDIA_EXPIRY_INDEX_NAME)
    ) {
      throw new Error('Temporary media indexes are not provisioned');
    }
  }
}
