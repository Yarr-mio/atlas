import { HttpException, HttpStatus } from '@nestjs/common';
import { STATUS_CODES } from 'node:http';
import { ErrorCode } from '@polaris/schema';
import { AppError, type ProblemExtensions } from '@/common/errors/app-error.ts';

export const PROBLEM_CONTENT_TYPE = 'application/problem+json';
const TYPE_BASE = 'https://polaris.dev/errors/';
const INTERNAL_DETAIL = '서버에서 오류가 났습니다. 잠시 뒤 다시 시도해 주세요.';

const HTTP_STATUS_CODES: Partial<Record<number, ErrorCode>> = {
  [HttpStatus.BAD_REQUEST]: ErrorCode.RequestInvalid,
  [HttpStatus.UNAUTHORIZED]: ErrorCode.AuthUnauthenticated,
  [HttpStatus.FORBIDDEN]: ErrorCode.AuthForbidden,
  [HttpStatus.NOT_FOUND]: ErrorCode.RequestNotFound,
};

export interface Problem extends ProblemExtensions {
  type: string;
  title: string;
  status: number;
  code: ErrorCode;
  detail: string;
  instance: string;
}

export interface ProblemContext {
  path: string;
  requestId: string;
}

interface ProblemParts {
  code: ErrorCode;
  status: number;
  detail: string;
  extensions?: ProblemExtensions;
}

function partsOf(exception: unknown): ProblemParts {
  if (exception instanceof AppError) {
    const { code, status, message, extensions } = exception;
    return { code, status, detail: message, extensions };
  }
  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    const code = HTTP_STATUS_CODES[status] ?? ErrorCode.RequestFailed;
    return { code, status, detail: exception.message };
  }
  return {
    code: ErrorCode.ServerInternal,
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    detail: INTERNAL_DETAIL,
  };
}

/** 예외 → RFC 9457 problem. 5xx는 내부 정보를 숨기고 instance에 요청 ID만 넣는다 */
export function toProblem(
  exception: unknown,
  context: ProblemContext,
): Problem {
  const { code, status, detail, extensions } = partsOf(exception);
  const isServerError = status >= Number(HttpStatus.INTERNAL_SERVER_ERROR);
  return {
    ...extensions,
    type: `${TYPE_BASE}${code}`,
    title: STATUS_CODES[status] ?? String(status),
    status,
    code,
    detail: isServerError ? INTERNAL_DETAIL : detail,
    instance: isServerError ? `urn:uuid:${context.requestId}` : context.path,
  };
}
