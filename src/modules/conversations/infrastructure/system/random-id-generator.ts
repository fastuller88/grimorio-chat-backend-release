import { randomUUID } from 'node:crypto';

import { Injectable } from '@nestjs/common';

import type { IdGenerator } from '../../application/ports/id-generator';

@Injectable()
export class RandomIdGenerator implements IdGenerator {
  generate(): string {
    return randomUUID();
  }
}
