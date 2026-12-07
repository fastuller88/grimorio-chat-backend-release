import { Injectable } from '@nestjs/common';

import type { MemoryClock } from '../../application/ports/clock';

@Injectable()
export class SystemMemoryClock implements MemoryClock {
  now(): Date {
    return new Date();
  }
}
