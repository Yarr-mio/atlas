import {
  type ArchitectureArrowView,
  deleteFixedItem,
  updateArchitectureArrow,
} from '@polaris/doc-model';
import { ArrowUpDown, Trash2 } from 'lucide-react';
import { useArchitectureEditor } from '@/editors/architecture/hooks/architecture-context';
import { editMessage } from '@/editors/architecture/lib/edit-message';
import { PANEL_SECTION } from '@/editors/canvas';
import { cellName, DraftField } from '@/shared/draft';
import { RightPanel } from '@/shared/right-panel';
import { asUndoStep } from '@/shared/undo';
import { Button } from '@/ui';

const LABEL_HINT = 'HTTP · WebSocket · 큐';

export interface ArrowPanelProps {
  arrow: ArchitectureArrowView;
  onClose: () => void;
}

/** 고른 화살표의 속성 패널: 라벨 · 두 끝 · 방향 */
export function ArrowPanel({ arrow, onClose }: ArrowPanelProps) {
  const { doc, undoOrigin, nodes } = useArchitectureEditor();
  const { id, from, to, label } = arrow;
  const update = (patch: Parameters<typeof updateArchitectureArrow>[2]) =>
    updateArchitectureArrow(doc, id, patch, undoOrigin);
  return (
    <RightPanel title="화살표 속성" onClose={onClose}>
      <section className={PANEL_SECTION}>
        <DraftField
          label="라벨"
          value={label}
          placeholder={LABEL_HINT}
          commit={(text) => editMessage(update({ label: text }))}
          cell={cellName(id, 'label')}
        />
        <p className="text-body-sm break-words text-text-secondary">
          {nodes.get(from)?.name} → {nodes.get(to)?.name}
        </p>
        <Button
          variant="secondary"
          size="sm"
          leadingIcon={<ArrowUpDown aria-hidden />}
          className="self-start"
          onClick={() => update({ from: to, to: from })}
        >
          방향 바꾸기
        </Button>
      </section>
      <section className={PANEL_SECTION}>
        <Button
          variant="danger"
          leadingIcon={<Trash2 aria-hidden />}
          className="self-start"
          onClick={() =>
            asUndoStep(undoOrigin, () => deleteFixedItem(doc, id, undoOrigin))
          }
        >
          화살표 삭제
        </Button>
        <p className="text-caption text-text-tertiary">
          Delete 키와 같습니다. 두 노드는 그대로 남습니다.
        </p>
      </section>
    </RightPanel>
  );
}
