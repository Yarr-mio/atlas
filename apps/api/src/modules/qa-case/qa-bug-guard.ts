import { HttpStatus } from '@nestjs/common';
import {
  ErrorCode,
  QaBugKind,
  type QaBugStatus as Status,
} from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';

export const BUG_NOT_FOUND = '버그 리포트를 찾을 수 없습니다.';
const STATUS_CONFLICT = '리포트 상태가 이미 바뀌었습니다.';
const ACTION_FORBIDDEN = '이 작업을 할 수 없습니다.';
const ASSIGNEE_INVALID = '같은 팀 팀원만 담당으로 지정할 수 있습니다.';
const CAUSE_MISSING = '원인을 입력해 주세요.';
const SUPPLEMENT_MISSING = '보완한 내용이 없습니다.';
const INCIDENT_READ_ONLY = '장애 종류 리포트는 보기만 할 수 있습니다.';
const INCIDENT_NOT_BUG =
  '장애는 버그 리포트로 작성할 수 없습니다. 장애 리포트 메뉴에서 작성해 주세요.';
const SEVERITY_INVALID = '리포트 종류에 맞지 않는 심각도입니다.';
const DRAFT_FORBIDDEN = '작성 중인 리포트는 작성자만 고칠 수 있습니다.';
const KIND_FIXED = '리포트 종류는 바꿀 수 없습니다.';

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

export function causeMissing(): AppError {
  return new AppError(
    ErrorCode.QaBugFixInvalid,
    HttpStatus.BAD_REQUEST,
    CAUSE_MISSING,
  );
}

export function supplementMissing(): AppError {
  return new AppError(
    ErrorCode.QaBugSupplementMissing,
    HttpStatus.BAD_REQUEST,
    SUPPLEMENT_MISSING,
  );
}

export function kindFixed(): AppError {
  return new AppError(
    ErrorCode.QaBugSubmitInvalid,
    HttpStatus.BAD_REQUEST,
    KIND_FIXED,
  );
}

export function draftForbidden(): AppError {
  return new AppError(
    ErrorCode.QaBugDraftForbidden,
    HttpStatus.FORBIDDEN,
    DRAFT_FORBIDDEN,
  );
}

export function severityInvalid(): AppError {
  return new AppError(
    ErrorCode.QaBugSubmitInvalid,
    HttpStatus.BAD_REQUEST,
    SEVERITY_INVALID,
  );
}

function rejectIncident(kind: QaBugKind, detail: string): void {
  if (kind === QaBugKind.enum.incident) {
    throw new AppError(
      ErrorCode.QaBugActionForbidden,
      HttpStatus.FORBIDDEN,
      detail,
    );
  }
}

/** 이미 저장된 장애 종류는 장애 리포트로 분리되어 조회만 허용 */
export function assertWritableKind(kind: QaBugKind): void {
  rejectIncident(kind, INCIDENT_READ_ONLY);
}

/** 새로 쓰는 값의 종류 확인, 장애는 장애 리포트 메뉴 안내 */
export function assertInputKind(kind: QaBugKind): void {
  rejectIncident(kind, INCIDENT_NOT_BUG);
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

/** 2차 테스트 기록, 요청 대상이 아닌 담당 개발자만 거절 */
export function assertTester(
  userId: string,
  { assigneeId, verifierId }: { assigneeId: string | null; verifierId: string },
): void {
  if (userId === assigneeId && userId !== verifierId) {
    throw actionForbidden();
  }
}

/** 지정한 사람만 허용, 지정 전이면 팀원 누구나 허용 */
export function assertAssigner(
  userId: string,
  assignerId: string | null,
): void {
  if (assignerId !== null) {
    assertActor(userId, assignerId);
  }
}
