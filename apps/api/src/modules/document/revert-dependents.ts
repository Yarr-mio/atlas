import { HttpStatus } from '@nestjs/common';
import { visibleDependents } from '@polaris/doc-model';
import { type DocumentInverseOp, ErrorCode } from '@polaris/schema';
import type * as Y from 'yjs';
import { AppError } from '@/common/errors/app-error.ts';

const LATER_CONTENT =
  '되돌리면 함께 사라지는 내용이 나중에 추가되어 되돌릴 수 없습니다. 추가된 내용을 먼저 지우거나 되돌린 뒤 다시 시도하세요.';
const DELETE_KIND = 'ydoc_item_delete';

/** 역연산을 적용한 문서에서, 지운 항목에 딸려 함께 사라진 내용이 있으면 거절한다(W14-fix34) */
export function assertNoLaterContent(
  doc: Y.Doc,
  ops: readonly DocumentInverseOp[],
): void {
  const removed = new Set(
    ops.flatMap((op) => (op.kind === DELETE_KIND ? [op.itemId] : [])),
  );
  if (removed.size > 0 && visibleDependents(doc, removed).length > 0) {
    throw new AppError(
      ErrorCode.DocumentRevertConflict,
      HttpStatus.CONFLICT,
      LATER_CONTENT,
    );
  }
}
