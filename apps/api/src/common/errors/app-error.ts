import type { ErrorCode } from '@polaris/schema';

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
