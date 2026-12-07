import { Controller, Get } from '@nestjs/common';
import {
  HealthCheck,
  HealthCheckResult,
  HealthCheckService,
  MongooseHealthIndicator,
} from '@nestjs/terminus';
import { ApiOkResponse, ApiServiceUnavailableResponse, ApiTags } from '@nestjs/swagger';

interface LivenessResponse {
  status: 'ok';
  service: 'grimorio-backend';
}

@ApiTags('health')
@Controller()
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly database: MongooseHealthIndicator,
  ) {}

  @Get('health')
  @ApiOkResponse({ description: 'The process is alive.' })
  liveness(): LivenessResponse {
    return { status: 'ok', service: 'grimorio-backend' };
  }

  @Get('ready')
  @HealthCheck()
  @ApiOkResponse({ description: 'The service is ready to receive traffic.' })
  @ApiServiceUnavailableResponse({ description: 'A required dependency is unavailable.' })
  readiness(): Promise<HealthCheckResult> {
    return this.health.check([() => this.database.pingCheck('mongodb', { timeout: 1_000 })]);
  }
}
