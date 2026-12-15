import { HttpStatus } from '@nestjs/common';
import { ErrorCode } from '@polaris/schema';

/** problem 응답 확장 필드 (API 계약 R-2) */
export interface ProblemExtensions {
  errors?: { path: string; message: string }[];
  current?: unknown;
  retryAfter?: number;
}

/** 서비스가 던지는 에러. 필터가 RFC 9457 problem 응답으로 바꾼다 */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly extensions: ProblemExtensions;

  constructor(
    code: ErrorCode,
    status: number,
    detail: string,
    extensions: ProblemExtensions = {},
  ) {
    super(detail);
    this.name = 'AppError';
    this.code = code;
    this.status = status;
    this.extensions = extensions;
  }
}

// 리뷰(2026-12-17): 서비스마다 새로 만들던 404 AppError(지역 notFound 3벌 · 그대로 쓴 것 7곳)를 모았다
/** 없거나 볼 수 없다(404). 다른 팀 것도 같은 응답(I05) */
export function notFoundError(detail: string): AppError {
  return new AppError(ErrorCode.RequestNotFound, HttpStatus.NOT_FOUND, detail);
}
