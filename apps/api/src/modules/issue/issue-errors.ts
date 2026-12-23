import { HttpStatus } from '@nestjs/common';
import { ErrorCode, type IssueDetail } from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';

const ISSUE_NOT_FOUND = '이슈를 찾을 수 없습니다.';
const LABEL_NOT_FOUND = '라벨을 찾을 수 없습니다.';
const VERSION_CONFLICT =
  '다른 사람이 먼저 이슈를 바꿨습니다. 새 값을 확인하세요.';
const PARENT_INVALID =
  '상위 이슈로 둘 수 없습니다. 하위 이슈는 한 단계까지만 둘 수 있습니다.';
const ASSIGNEE_NOT_MEMBER = '담당은 같은 팀 멤버만 둘 수 있습니다.';
const LABEL_INVALID = '이 프로젝트의 라벨이 아닙니다.';
const LINK_DOC_INVALID =
  '관련 문서는 이 프로젝트의 개발 문서만 고를 수 있습니다.';
const LABEL_TAKEN = '같은 이름의 라벨이 이미 있습니다.';

export function issueNotFound(): AppError {
  return notFoundError(ISSUE_NOT_FOUND);
}

export function labelNotFound(): AppError {
  return notFoundError(LABEL_NOT_FOUND);
}

/** version이 다르면 지금 값을 함께 돌려준다(S-8) */
export function versionConflict(current: IssueDetail): AppError {
  return new AppError(
    ErrorCode.IssueVersionConflict,
    HttpStatus.CONFLICT,
    VERSION_CONFLICT,
    { current },
  );
}

export function parentInvalid(): AppError {
  return new AppError(
    ErrorCode.IssueParentInvalid,
    HttpStatus.BAD_REQUEST,
    PARENT_INVALID,
  );
}

export function assigneeNotMember(): AppError {
  return new AppError(
    ErrorCode.IssueAssigneeNotMember,
    HttpStatus.BAD_REQUEST,
    ASSIGNEE_NOT_MEMBER,
  );
}

export function labelInvalid(): AppError {
  return new AppError(
    ErrorCode.IssueLabelInvalid,
    HttpStatus.BAD_REQUEST,
    LABEL_INVALID,
  );
}

export function linkDocInvalid(): AppError {
  return new AppError(
    ErrorCode.IssueLinkDocInvalid,
    HttpStatus.BAD_REQUEST,
    LINK_DOC_INVALID,
  );
}

export function labelTaken(): AppError {
  return new AppError(ErrorCode.LabelTaken, HttpStatus.CONFLICT, LABEL_TAKEN);
}
