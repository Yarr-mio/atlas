import {
  addIaNode,
  linkItems,
  selectIaNodes,
  selectLinks,
} from '@polaris/doc-model';
import { useCallback } from 'react';
import type * as Y from 'yjs';
import type { ScreenSource } from '@/editors/links';
import { asUndoStep, type UndoOrigin } from '@/shared/undo';

/**
 * `화면에서 가져오기`(IA-2): 디자인 캔버스 최상위 프레임마다 항목을 첫 최상위 항목 아래에 만들고 그 화면과 잇는다.
 * 이미 살아 있는 항목과 이어진 화면은 다시 만들지 않는다(지운 항목에 남은 연결은 세지 않는다). ⌘Z 한 번에 모두 돌아간다. 만든 항목 수
 */
export function useIaScreenImport(
  doc: Y.Doc,
  undoOrigin: UndoOrigin,
  screens: ScreenSource | null,
): (() => number) | null {
  const run = useCallback(() => {
    if (!screens) {
      return 0;
    }
    const nodes = selectIaNodes(doc);
    const live = new Set(nodes.map((node) => node.id));
    const linked = new Set(
      selectLinks(doc)
        .filter(
          (link) =>
            link.targetDocument === screens.documentId && live.has(link.source),
        )
        .map((link) => link.targetItem),
    );
    const fresh = screens.screens.filter((screen) => !linked.has(screen.id));
    const parent = nodes.find((node) => node.parent === null);
    asUndoStep(undoOrigin, () =>
      doc.transact(() => {
        for (const screen of fresh) {
          const id = addIaNode(
            doc,
            { parent: parent?.id ?? null, title: screen.name },
            undoOrigin,
          );
          if (id) {
            linkItems(
              doc,
              {
                source: id,
                targetDocument: screens.documentId,
                targetItem: screen.id,
              },
              undoOrigin,
            );
          }
        }
      }, undoOrigin),
    );
    return fresh.length;
  }, [doc, undoOrigin, screens]);
  return screens ? run : null;
}
