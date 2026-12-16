import { linkScreen, removeLink } from '@polaris/doc-model';
import { useCallback } from 'react';
import type * as Y from 'yjs';
import { asUndoStep, type UndoOrigin } from '@/shared/undo';

/** 화면 ↔ PRD 요구사항 연결을 달거나 푼다(SB-6). 한 번에 하나씩 ⌘Z 대상 */
export function useRequirementLinks(
  doc: Y.Doc,
  undoOrigin: UndoOrigin,
  prdDocumentId: string | undefined,
) {
  const link = useCallback(
    (frameId: string, requirementId: string) => {
      if (prdDocumentId) {
        asUndoStep(undoOrigin, () =>
          linkScreen(
            doc,
            {
              source: frameId,
              targetDocument: prdDocumentId,
              targetItem: requirementId,
            },
            undoOrigin,
          ),
        );
      }
    },
    [doc, undoOrigin, prdDocumentId],
  );
  const unlink = useCallback(
    (linkId: string) =>
      asUndoStep(undoOrigin, () => removeLink(doc, linkId, undoOrigin)),
    [doc, undoOrigin],
  );
  return { link, unlink };
}
