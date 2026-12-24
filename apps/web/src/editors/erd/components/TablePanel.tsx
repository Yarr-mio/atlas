import { deleteFixedItem, updateErdTable } from '@polaris/doc-model';
import { ErdItemType, FIXED_DOC_TEXT_MAX } from '@polaris/schema';
import { Plus, Trash2 } from 'lucide-react';
import { PANEL_SECTION, PANEL_SECTION_TITLE } from '@/editors/canvas';
import { ColumnFields } from '@/editors/erd/components/ColumnFields';
import { PlanningSection } from '@/editors/erd/components/PlanningSection';
import { LinkSource } from '@/editors/links';
import { DraftField } from '@/shared/draft';
import { useErdEditor } from '@/editors/erd/hooks/erd-editor-context';
import { addColumn } from '@/editors/erd/lib/add-column';
import { editMessage } from '@/editors/erd/lib/edit-message';
import type { ErdCard } from '@/editors/erd/lib/erd-model';
import { RightPanel } from '@/shared/right-panel';
import { Button, TextArea } from '@/ui';

/** 컬럼 표: 캔버스 카드와 같은 데이터 */
function ColumnTable({ card }: { card: ErdCard }) {
  const { doc, undoOrigin } = useErdEditor();
  return (
    <section className={PANEL_SECTION}>
      <h3 className={PANEL_SECTION_TITLE}>컬럼 {card.columns.length}</h3>
      <ul>
        {card.columns.map((column) => (
          <ColumnFields key={column.id} card={card} column={column} />
        ))}
      </ul>
      <Button
        variant="secondary"
        size="sm"
        leadingIcon={<Plus aria-hidden />}
        className="self-start"
        onClick={() => addColumn(doc, card, undoOrigin)}
      >
        컬럼 추가
      </Button>
    </section>
  );
}

export interface TablePanelProps {
  card: ErdCard;
  onClose: () => void;
}

/** 고른 테이블의 속성 패널: 이름 · 주석 · 컬럼 표 · 이은 기획 항목 */
export function TablePanel({ card, onClose }: TablePanelProps) {
  const { doc, undoOrigin } = useErdEditor();
  return (
    <LinkSource itemId={card.id}>
      <RightPanel title="테이블 속성" onClose={onClose}>
        <section className={PANEL_SECTION}>
          <DraftField
            label="테이블 이름"
            value={card.name}
            commit={(name) =>
              editMessage(
                ErdItemType.enum.table,
                updateErdTable(doc, card.id, { name }, undoOrigin),
              )
            }
          />
          <TextArea
            label="주석"
            value={card.comment}
            maxLength={FIXED_DOC_TEXT_MAX}
            onChange={(event) =>
              updateErdTable(
                doc,
                card.id,
                { comment: event.target.value },
                undoOrigin,
              )
            }
          />
        </section>
        <ColumnTable card={card} />
        <PlanningSection tableId={card.id} />
        <section className={PANEL_SECTION}>
          <Button
            variant="danger"
            leadingIcon={<Trash2 aria-hidden />}
            className="self-start"
            onClick={() => deleteFixedItem(doc, card.id, undoOrigin)}
          >
            테이블 삭제
          </Button>
          <p className="text-caption text-text-tertiary">
            이 테이블에 붙은 관계선도 함께 지워집니다.
          </p>
        </section>
      </RightPanel>
    </LinkSource>
  );
}
