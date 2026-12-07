import { randomUUID } from 'node:crypto';

import { Injectable } from '@nestjs/common';

import type { MemoryIdGenerator } from '../../application/ports/id-generator';

@Injectable()
export class RandomMemoryIdGenerator implements MemoryIdGenerator {
  generate(): string {
    return randomUUID();
  }
}
