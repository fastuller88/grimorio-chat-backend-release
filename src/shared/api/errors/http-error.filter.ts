import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import type { Request, Response } from 'express';

interface RequestWithId extends Request {
  id: string;
}

interface ValidationResponse {
  message?: string | string[];
}

interface PublicErrorResponse {
  code: string;
  message: string;
}

const PUBLIC_ERROR_CODE_PATTERN = /^[a-z][a-z0-9_]{0,63}$/u;

const statusCodes: Partial<Record<number, string>> = {
  [HttpStatus.BAD_REQUEST]: 'invalid_request',
  [HttpStatus.UNAUTHORIZED]: 'authentication_required',
  [HttpStatus.FORBIDDEN]: 'forbidden',
  [HttpStatus.NOT_FOUND]: 'resource_not_found',
  [HttpStatus.CONFLICT]: 'conflict',
  [HttpStatus.TOO_MANY_REQUESTS]: 'rate_limit_exceeded',
  [HttpStatus.SERVICE_UNAVAILABLE]: 'service_unavailable',
};

@Catch()
export class HttpErrorFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const request = context.getRequest<RequestWithId>();
    const response = context.getResponse<Response>();
    const status = exception instanceof HttpException ? exception.getStatus() : 500;
    const exceptionResponse =
      exception instanceof HttpException ? exception.getResponse() : undefined;
    const validation = this.getValidationDetails(exceptionResponse);
    const publicError = this.getPublicError(exceptionResponse);

    response.status(status).json({
      error: {
        code:
          validation.length > 0
            ? 'validation_failed'
            : (publicError?.code ?? statusCodes[status] ?? 'internal_error'),
        message: publicError?.message ?? this.getPublicMessage(status, validation),
        requestId: request.id || String(response.getHeader('X-Request-Id') ?? ''),
        ...(validation.length > 0 ? { details: validation } : {}),
      },
    });
  }

  private getPublicError(value: string | object | undefined): PublicErrorResponse | null {
    if (
      typeof value !== 'object' ||
      value === null ||
      !('code' in value) ||
      typeof value.code !== 'string' ||
      !PUBLIC_ERROR_CODE_PATTERN.test(value.code) ||
      !('message' in value) ||
      typeof value.message !== 'string' ||
      value.message.length === 0 ||
      value.message.length > 160
    ) {
      return null;
    }
    return { code: value.code, message: value.message };
  }

  private getValidationDetails(value: string | object | undefined): string[] {
    if (typeof value !== 'object' || value === null || !('message' in value)) {
      return [];
    }
    const { message } = value as ValidationResponse;
    return Array.isArray(message) ? message : [];
  }

  private getPublicMessage(status: number, validation: string[]): string {
    if (validation.length > 0) {
      return 'Request validation failed';
    }
    if (status >= 500) {
      return status === 503 ? 'Service unavailable' : 'Internal server error';
    }
    return HttpStatus[status]?.replaceAll('_', ' ').toLowerCase() ?? 'Request failed';
  }
}
