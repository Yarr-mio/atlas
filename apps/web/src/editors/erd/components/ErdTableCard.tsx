import { Plus } from 'lucide-react';
import { memo } from 'react';
import { ColumnRow } from '@/editors/erd/components/ColumnRow';
import { ErdTableHeader } from '@/editors/erd/components/ErdTableHeader';
import {
  EditField,
  type EditTarget,
  type ErdEditorValue,
  useErdEditor,
} from '@/editors/erd/hooks/erd-editor-context';
import { addColumn } from '@/editors/erd/lib/add-column';
import { COLUMN_GRID } from '@/editors/erd/lib/erd-config';
import type { ErdCard } from '@/editors/erd/lib/erd-model';
import { cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const HEADINGS = ['키', '컬럼', '타입'] as const;

interface TableCardProps extends Omit<ErdEditorValue, 'model'> {
  card: ErdCard;
}

/** 다른 카드를 고칠 때는 다시 그리지 않는다. 넘기는 값이 모두 그대로면 앞의 그림을 쓴다 */
const TableCard = memo(function TableCard(props: TableCardProps) {
  const { card, focusColumnId, ...editor } = props;
  const add = () => {
    const id = addColumn(editor.doc, card, editor.undoOrigin);
    if (id !== null) {
      editor.edit({ id, field: EditField.Name });
    }
  };
  return (
    <div
      data-testid="erd-table"
      className="w-64 rounded-card border border-border bg-surface shadow-card"
    >
      <ErdTableHeader card={card} {...editor} />
      <div role="table" aria-label={`${card.name} 테이블`}>
        <div
          role="row"
          className={cx(
            COLUMN_GRID,
            'h-8 border-y border-border-subtle bg-surface-subtle text-caption font-medium text-text-secondary',
          )}
        >
          {HEADINGS.map((heading) => (
            <span
              key={heading}
              role="columnheader"
              className="flex h-full items-center border-l border-border-subtle px-2 first:border-l-0"
            >
              {heading}
            </span>
          ))}
        </div>
        {card.columns.map((column) => (
          <ColumnRow
            key={column.id}
            {...editor}
            card={card}
            column={column}
            focused={column.id === focusColumnId}
          />
        ))}
      </div>
      <button
        type="button"
        onClick={add}
        className={cx(
          'nodrag nopan flex h-8 w-full items-center gap-1 rounded-b-card px-2 text-caption text-text-tertiary hover:bg-surface-hover hover:text-text [&_svg]:size-3.5',
          FOCUS_RING,
        )}
      >
        <Plus aria-hidden />
        컬럼 추가
      </button>
    </div>
  );
});

const concerns = (card: ErdCard, target: EditTarget | null) =>
  target !== null &&
  (target.id === card.id || card.columns.some(({ id }) => id === target.id));

/** 캔버스 노드 하나 = 테이블 카드(D13). 테이블이 지워졌으면 아무것도 그리지 않는다 */
export function ErdTableCard({ tableId }: { tableId: string }) {
  const { model, editing, ...editor } = useErdEditor();
  const card = model.cards.get(tableId);
  return card ? (
    <TableCard
      card={card}
      {...editor}
      editing={concerns(card, editing) ? editing : null}
    />
  ) : null;
}
