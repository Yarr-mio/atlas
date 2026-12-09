import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PROBLEM_CONTENT_TYPE, toProblem } from '@/common/errors/problem.ts';

interface HttpRequest {
  id?: unknown;
  originalUrl: string;
}

interface HttpResponse {
  status(code: number): HttpResponse;
  type(contentType: string): HttpResponse;
  json(body: unknown): void;
}

function pathOf(url: string): string {
  return url.split('?')[0] ?? url;
}

/** 모든 예외를 application/problem+json 응답으로 바꾼다 (API 계약 R-2) */
@Catch()
export class ProblemFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<HttpRequest>();
    const requestId =
      typeof request.id === 'string' ? request.id : randomUUID();
    const problem = toProblem(exception, {
      path: pathOf(request.originalUrl),
      requestId,
    });
    if (problem.status >= Number(HttpStatus.INTERNAL_SERVER_ERROR)) {
      this.logger.error({ err: exception, requestId }, problem.code);
    }
    http
      .getResponse<HttpResponse>()
      .status(problem.status)
      .type(PROBLEM_CONTENT_TYPE)
      .json(problem);
  }
}
