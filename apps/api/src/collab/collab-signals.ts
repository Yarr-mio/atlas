import {
  type CollabDenyReason,
  type CollabSignal,
  CollabSignalType,
  ErrorCode,
} from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';

/** 연결 거절 이유, 로그인 안 됨을 빼면 모두 not_found */
export function denyReason(error: unknown): CollabDenyReason {
  return error instanceof AppError &&
    error.code === ErrorCode.AuthUnauthenticated
    ? 'unauthenticated'
    : 'not_found';
}

/** 저장 검증 실패 알림 */
export function rejectedSignal(paths: string[]): string {
  const signal: CollabSignal = {
    type: CollabSignalType.enum.store_rejected,
    paths,
  };
  return JSON.stringify(signal);
}
