import { linkScreen, unlinkScreen } from '@polaris/doc-model';
import { useCallback } from 'react';
import type * as Y from 'yjs';
import { asUndoStep, type UndoOrigin } from '@/shared/undo';

/** 화면 ↔ PRD 요구사항 연결을 달거나 푼다(SB-6). 푸는 것은 그 쌍의 연결을 모두 지운다. 한 번에 하나씩 ⌘Z 대상 */
export function useRequirementLinks(
  doc: Y.Doc,
  undoOrigin: UndoOrigin,
  prdDocumentId: string | undefined,
) {
  const write = useCallback(
    (
      command: typeof linkScreen | typeof unlinkScreen,
      frameId: string,
      requirementId: string,
    ) => {
      if (prdDocumentId) {
        asUndoStep(undoOrigin, () =>
          command(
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
  const link = useCallback(
    (frameId: string, requirementId: string) =>
      write(linkScreen, frameId, requirementId),
    [write],
  );
  const unlink = useCallback(
    (frameId: string, requirementId: string) =>
      write(unlinkScreen, frameId, requirementId),
    [write],
  );
  return { link, unlink };
}
