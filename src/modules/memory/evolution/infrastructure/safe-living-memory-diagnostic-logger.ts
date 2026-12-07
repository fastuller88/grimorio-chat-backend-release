import { Logger } from '@nestjs/common';
import type {
  LivingMemoryDiagnosticEvent,
  LivingMemoryDiagnosticPort,
} from '../application/living-memory-diagnostic.port';

export class SafeLivingMemoryDiagnosticLogger implements LivingMemoryDiagnosticPort {
  private readonly logger = new Logger('LivingMemory');

  record(event: LivingMemoryDiagnosticEvent): void {
    this.logger.log(JSON.stringify(event));
  }
}
