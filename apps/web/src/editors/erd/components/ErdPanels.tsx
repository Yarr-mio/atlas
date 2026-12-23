import { useEffect, useRef } from 'react';
import { useCanvasFocus } from '@/editors/canvas';
import { TablePanel } from '@/editors/erd/components/TablePanel';
import { useErdEditor } from '@/editors/erd/hooks/erd-editor-context';
import { RelationPanel } from '@/editors/erd/relations/components/RelationPanel';

/** 문서를 연 채 다른 `[[ERD#이름]]`을 누르면 그 테이블로 화면을 옮긴다. 처음 연 테이블은 캔버스가 맞춘다 */
function useFollowFocus(tableId: string | null): void {
  const focus = useCanvasFocus();
  const shown = useRef(tableId);
  useEffect(() => {
    if (shown.current !== tableId) {
      shown.current = tableId;
      if (tableId !== null) {
        focus(tableId);
      }
    }
  }, [tableId, focus]);
}

export interface ErdPanelsProps {
  selectedId: string | null;
  focusTableId: string | null;
  onClose: () => void;
}

/** 오른쪽 패널: 고른 테이블이나 관계선의 속성. Canvas 안에서 그린다 */
export function ErdPanels({
  selectedId,
  focusTableId,
  onClose,
}: ErdPanelsProps) {
  const { model } = useErdEditor();
  useFollowFocus(focusTableId);
  const card = model.cards.get(selectedId ?? '');
  if (card) {
    return <TablePanel key={card.id} card={card} onClose={onClose} />;
  }
  const relation = model.relations.find(({ id }) => id === selectedId);
  return relation ? (
    <RelationPanel relation={relation} onClose={onClose} />
  ) : null;
}
