import { addIaLink } from '@polaris/doc-model';
import { useCallback, useState } from 'react';
import type * as Y from 'yjs';
import type { UndoOrigin } from '@/shared/undo';

/** 이동 연결 고르기 상태(IA-8). source가 없으면 출발을 고를 차례 */
export interface IaLinking {
  readonly source: string | null;
}

export interface IaLinkingInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  /** 고른 항목을 화면에서도 고른다 */
  onSource: (id: string) => void;
  onCreated: (linkId: string) => void;
}

/** 도구 모음 `이동 연결` · 패널 `＋ 추가` → 대상 항목을 누르면 연결이 생기고 끝난다 */
export function useIaLinking({
  doc,
  undoOrigin,
  onSource,
  onCreated,
}: IaLinkingInput) {
  const [linking, setLinking] = useState<IaLinking | null>(null);
  const start = useCallback(
    (source: string | null) => setLinking({ source }),
    [],
  );
  const cancel = useCallback(() => setLinking(null), []);
  const pick = useCallback(
    (id: string) => {
      const source = linking?.source ?? null;
      if (source === null) {
        setLinking({ source: id });
        onSource(id);
        return;
      }
      if (id === source) {
        return;
      }
      const created = addIaLink(doc, { from: source, to: id }, undoOrigin);
      if (created) {
        setLinking(null);
        onCreated(created);
      }
    },
    [doc, undoOrigin, linking, onSource, onCreated],
  );
  return { linking, start, cancel, pick };
}
