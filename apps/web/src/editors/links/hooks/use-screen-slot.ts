import { linkItems, selectLinks, unlinkItems } from '@polaris/doc-model';
import { useCallback, useMemo } from 'react';
import type * as Y from 'yjs';
import {
  type ScreenSlot,
  type ScreenSource,
  type SlotLink,
  slotLinks,
} from '@/editors/links/lib/screen-source';
import { useDocSelector } from '@/shared/collab';
import { asUndoStep, type UndoOrigin } from '@/shared/undo';

export interface ScreenSlotState {
  /** 이 칸의 첫 연결. 없으면 null */
  readonly linked: SlotLink | null;
  /** 칸을 그 대상으로 바꾼다(null이면 비운다). 앞 연결은 풀린다. ⌘Z 한 번 */
  readonly choose: (targetId: string | null) => void;
}

/**
 * 항목의 화면 · 요소 칸(IA-4 연결 화면 · FL-8 연결할 화면 · 요소): 화면 설계 항목으로 가는 추적 연결 하나로 둔다.
 * 연결은 이 문서에 있고(ADR-003) 연결 절 목록에도 함께 보인다
 */
export interface ScreenSlotInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  /** 연결을 다는 항목(IA 항목 · 흐름 단계) */
  itemId: string;
  source: ScreenSource | null;
  slot: ScreenSlot;
}

export function useScreenSlot({
  doc,
  undoOrigin,
  itemId,
  source,
  slot,
}: ScreenSlotInput): ScreenSlotState {
  const links = useDocSelector(doc, selectLinks);
  const all = useMemo(
    () => (source ? slotLinks(links, itemId, source, slot) : []),
    [links, itemId, source, slot],
  );
  const choose = useCallback(
    (targetId: string | null) => {
      if (!source) {
        return;
      }
      const pair = (targetItem: string) => ({
        source: itemId,
        targetDocument: source.documentId,
        targetItem,
      });
      asUndoStep(undoOrigin, () =>
        doc.transact(() => {
          for (const old of all) {
            if (old.id !== targetId) {
              unlinkItems(doc, pair(old.id), undoOrigin);
            }
          }
          if (targetId) {
            linkItems(doc, pair(targetId), undoOrigin);
          }
        }, undoOrigin),
      );
    },
    [doc, undoOrigin, itemId, source, all],
  );
  return { linked: all[0] ?? null, choose };
}
