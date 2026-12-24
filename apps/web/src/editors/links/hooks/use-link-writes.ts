import {
  type LinkItemsInput,
  type LinkView,
  linkItems,
  type TraceLinkInput,
  unlinkItems,
} from '@polaris/doc-model';
import type { LinkTargetRef } from '@polaris/schema';
import { useMemo } from 'react';
import type * as Y from 'yjs';
import { asUndoStep, type UndoOrigin } from '@/shared/undo';

/** 고른 대상. 엔드포인트 · 테이블은 고를 때 본 해시를 "바뀜" 확인값으로 함께 적는다(CD-9) */
export interface PickedTarget extends LinkTargetRef {
  readonly acknowledgedHash?: string;
}

export interface LinkWrites {
  link: (target: PickedTarget) => void;
  unlink: (link: LinkView) => void;
  /** 끊긴 연결의 대상을 새 대상으로 바꾼다(TR-5). ⌘Z 한 번에 옛 연결로 돌아간다 */
  replace: (link: LinkView, target: PickedTarget) => void;
}

const toTarget = (
  source: string,
  { documentId, itemKey, ...baseline }: PickedTarget,
): LinkItemsInput => ({
  source,
  targetDocument: documentId,
  targetItem: itemKey,
  ...baseline,
});

const toLinked = (link: LinkView): TraceLinkInput => ({
  source: link.source,
  targetDocument: link.targetDocument,
  targetItem: link.targetItem,
});

/** 연결 쓰기는 doc-model 명령으로만, 한 번에 ⌘Z 한 번 단위로 */
export function useLinkWrites(
  doc: Y.Doc,
  undoOrigin: UndoOrigin,
  source: string,
): LinkWrites {
  return useMemo(
    () => ({
      link: (target) =>
        asUndoStep(undoOrigin, () =>
          linkItems(doc, toTarget(source, target), undoOrigin),
        ),
      unlink: (link) =>
        asUndoStep(undoOrigin, () =>
          unlinkItems(doc, toLinked(link), undoOrigin),
        ),
      replace: (link, target) =>
        asUndoStep(undoOrigin, () =>
          doc.transact(() => {
            unlinkItems(doc, toLinked(link), undoOrigin);
            linkItems(doc, toTarget(source, target), undoOrigin);
          }, undoOrigin),
        ),
    }),
    [doc, undoOrigin, source],
  );
}
