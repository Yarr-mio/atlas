import { HttpStatus, Logger } from '@nestjs/common';
import { ErrorCode } from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import type { StoreTarget } from '@/modules/document/collab-context.ts';
import type { StoreResult } from '@/modules/document/document-store.service.ts';
import type { LiveDocuments } from '@/modules/document/live-documents.ts';

const SAVE_FAILED =
  '저장하지 못한 변경이 있어 태그를 달 수 없습니다. 잠시 뒤 다시 시도해 주세요.';

const logger = new Logger('PendingEdits');

async function save(
  live: LiveDocuments,
  target: StoreTarget,
): Promise<StoreResult> {
  try {
    return await live.savePending(target);
  } catch (error) {
    logger.error(
      `문서 ${target.documentId}를 태그 전에 저장하지 못했습니다`,
      error,
    );
    return { ok: false, paths: [] };
  }
}

/** 태그에서 빠지는 편집이 없도록 입력 중인 편집을 지금 저장한다. 저장에 실패하면 409 */
export async function savePendingEdits(
  live: LiveDocuments,
  target: StoreTarget,
): Promise<void> {
  const { ok } = await save(live, target);
  if (!ok) {
    throw new AppError(
      ErrorCode.VersionSavePending,
      HttpStatus.CONFLICT,
      SAVE_FAILED,
    );
  }
}
