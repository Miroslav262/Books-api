import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
} from '@nestjs/common';

import type { Request, Response } from 'express';
import { LogsService } from '../modules/logs/logs.service';

interface AuthenticatedRequest extends Request {
  user?: {
    userId: number;
    username: string;
  };
}

@Catch()
@Injectable()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  constructor(private readonly logsService: LogsService) {}

  async catch(exception: unknown, host: ArgumentsHost) {
    const context = host.switchToHttp();

    const request = context.getRequest<AuthenticatedRequest>();
    const response = context.getResponse<Response>();

    const statusCode =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const message =
      exception instanceof HttpException
        ? exception.message
        : 'Internal server error';

    try {
      await this.logsService.logError({
        message,
        stack: exception instanceof Error ? exception.stack : undefined,
        statusCode,
        method: request.method,
        url: request.originalUrl,
        userId: request.user?.userId,
      });
    } catch (loggingError) {
      this.logger.error(
        'Failed to save error to MongoDB',
        loggingError instanceof Error ? loggingError.stack : undefined,
      );
    }

    if (exception instanceof HttpException) {
      response.status(statusCode).json(exception.getResponse());
    } else {
      this.logger.error(
        message,
        exception instanceof Error ? exception.stack : undefined,
      );

      response.status(statusCode).json({
        statusCode,
        message: 'Internal server error',
      });
    }
  }
}
