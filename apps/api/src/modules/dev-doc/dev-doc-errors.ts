import { HttpStatus } from '@nestjs/common';
import { ErrorCode } from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';

const DEV_DOC_NOT_FOUND = '개발 문서를 찾을 수 없습니다.';
const BRANCH_NOT_FOUND = '브랜치 폴더를 찾을 수 없습니다.';
const NAME_RESERVED =
  '공통 문서 이름(API 명세 · ERD · 아키텍처 개요 · 환경 · 배포)은 쓸 수 없습니다.';
const FIXED = '고정 문서는 지우거나 이름을 바꿀 수 없습니다.';

export function devDocNotFound(): AppError {
  return notFoundError(DEV_DOC_NOT_FOUND);
}

export function branchNotFound(): AppError {
  return notFoundError(BRANCH_NOT_FOUND);
}

export function nameReserved(): AppError {
  return new AppError(
    ErrorCode.DevDocNameReserved,
    HttpStatus.BAD_REQUEST,
    NAME_RESERVED,
  );
}

/** 고정 문서 4종은 지울 수 없고 이름을 바꿀 수 없다(CM-1) */
export function fixedDevDoc(): AppError {
  return new AppError(ErrorCode.DevDocFixed, HttpStatus.BAD_REQUEST, FIXED);
}
