import { HttpStatus } from '@nestjs/common';
import { ErrorCode } from '@polaris/schema';
import { z } from 'zod';
import { AppError } from '@/common/errors/app-error.ts';

const CURSOR_ENCODING = 'base64url';
const CursorId = z.uuid();

/** 목록 커서(R-3). 마지막 행 id만 담고, 정렬 키 비교는 DB가 그 행으로 한다 */
export function encodePageCursor(id: string): string {
  return Buffer.from(id).toString(CURSOR_ENCODING);
}

export function invalidCursor(): AppError {
  return new AppError(
    ErrorCode.RequestInvalid,
    HttpStatus.BAD_REQUEST,
    '페이지 커서가 올바르지 않습니다.',
    { errors: [{ path: 'cursor', message: 'invalid cursor' }] },
  );
}

export function decodePageCursor(cursor: string): string {
  const id = CursorId.safeParse(
    Buffer.from(cursor, CURSOR_ENCODING).toString('utf8'),
  );
  if (!id.success) {
    throw invalidCursor();
  }
  return id.data;
}
