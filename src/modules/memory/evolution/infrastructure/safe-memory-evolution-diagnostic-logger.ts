import { Logger } from '@nestjs/common';

import type {
  MemoryEvolutionDiagnosticEvent,
  MemoryEvolutionDiagnosticPort,
} from '../application/memory-evolution-diagnostic.port';

export class SafeMemoryEvolutionDiagnosticLogger implements MemoryEvolutionDiagnosticPort {
  private readonly logger = new Logger('MemoryEvolution');

  record(event: MemoryEvolutionDiagnosticEvent): void {
    this.logger.log(JSON.stringify(event));
  }
}
