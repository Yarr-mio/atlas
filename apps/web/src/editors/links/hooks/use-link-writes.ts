import {
  type LinkView,
  linkItems,
  type TraceLinkInput,
  unlinkItems,
} from '@polaris/doc-model';
import type { LinkTargetRef } from '@polaris/schema';
import { useMemo } from 'react';
import type * as Y from 'yjs';
import { asUndoStep, type UndoOrigin } from '@/shared/undo';

export interface LinkWrites {
  link: (target: LinkTargetRef) => void;
  unlink: (link: LinkView) => void;
  /** 끊긴 연결의 대상을 새 대상으로 바꾼다(TR-5). ⌘Z 한 번에 옛 연결로 돌아간다 */
  replace: (link: LinkView, target: LinkTargetRef) => void;
}

const toTarget = (source: string, target: LinkTargetRef): TraceLinkInput => ({
  source,
  targetDocument: target.documentId,
  targetItem: target.itemKey,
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
