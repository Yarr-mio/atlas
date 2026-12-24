import { HttpStatus } from '@nestjs/common';
import {
  ErrorCode,
  QaBugStatus,
  type QaBugStatus as Status,
} from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';

export const BUG_NOT_FOUND = '버그 리포트를 찾을 수 없습니다.';
const STATUS_CONFLICT = '리포트 상태가 이미 바뀌었습니다.';
const ACTION_FORBIDDEN = '이 작업을 할 수 없습니다.';
const ASSIGNEE_INVALID = '같은 팀 팀원만 담당으로 지정할 수 있습니다.';

export function bugNotFound(): AppError {
  return notFoundError(BUG_NOT_FOUND);
}

export function statusConflict(): AppError {
  return new AppError(
    ErrorCode.QaBugStatusConflict,
    HttpStatus.CONFLICT,
    STATUS_CONFLICT,
  );
}

export function actionForbidden(): AppError {
  return new AppError(
    ErrorCode.QaBugActionForbidden,
    HttpStatus.FORBIDDEN,
    ACTION_FORBIDDEN,
  );
}

export function assigneeInvalid(): AppError {
  return new AppError(
    ErrorCode.QaBugAssigneeInvalid,
    HttpStatus.BAD_REQUEST,
    ASSIGNEE_INVALID,
  );
}

export function assertStatus(
  current: Status,
  allowed: readonly Status[],
): void {
  if (!allowed.includes(current)) {
    throw statusConflict();
  }
}

export function assertActor(userId: string, expected: string | null): void {
  if (expected === null || userId !== expected) {
    throw actionForbidden();
  }
}

export const ASSIGNABLE: readonly Status[] = [
  QaBugStatus.enum.awaiting_fix,
  QaBugStatus.enum.needs_repro,
  QaBugStatus.enum.fixing,
  QaBugStatus.enum.awaiting_reverify,
];
