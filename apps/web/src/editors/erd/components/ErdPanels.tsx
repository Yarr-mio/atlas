import { useFollowFocus } from '@/editors/canvas';
import { TablePanel } from '@/editors/erd/components/TablePanel';
import { useErdEditor } from '@/editors/erd/hooks/erd-editor-context';
import { RelationPanel } from '@/editors/erd/relations/components/RelationPanel';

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
