import { HttpStatus } from '@nestjs/common';
import { ErrorCode } from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';

const DOCUMENT_NOT_FOUND = '기획 문서를 찾을 수 없습니다.';
const ITEM_NOT_FOUND = '기획 항목을 찾을 수 없습니다.';
const ITEM_UNSUPPORTED =
  '개발 담당과 개발 문서 연결은 요구사항과 화면에만 달 수 있습니다.';
const SAVE_REJECTED =
  '기획 문서에 저장할 수 없는 내용이 있어 연결을 바꾸지 못했습니다.';

export function planningDocumentNotFound(): AppError {
  return notFoundError(DOCUMENT_NOT_FOUND);
}

export function planningItemNotFound(): AppError {
  return notFoundError(ITEM_NOT_FOUND);
}

export function itemUnsupported(): AppError {
  return new AppError(
    ErrorCode.DevLinkItemUnsupported,
    HttpStatus.BAD_REQUEST,
    ITEM_UNSUPPORTED,
  );
}

export function saveRejected(): AppError {
  return new AppError(
    ErrorCode.DevLinkSaveRejected,
    HttpStatus.CONFLICT,
    SAVE_REJECTED,
  );
}
