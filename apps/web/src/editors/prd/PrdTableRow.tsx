import { PRD_TABLE_COLUMNS, type PrdTableKey } from '@polaris/schema';
import { Link2, X } from 'lucide-react';
import type * as Y from 'yjs';
import { PrdCellInput } from '@/editors/prd/PrdCellInput';
import {
  cellLabel,
  COLUMN_TEXT,
  type TableRowView,
} from '@/editors/prd/prd-table-config';
import type { UndoOrigin } from '@/shared/undo';
import { Button, cx, IconButton } from '@/ui';

/** FR ID 칸: 자동 번호라 글자로만 보이고, 아래에 `연결` 버튼(PRD-11) */
const CODE_COLUMN = 'code';
const CELL = 'border-r border-border px-3 py-2.5 align-top';

interface CodeCellProps {
  code: string;
  selected: boolean;
  onLink?: () => void;
}

function CodeCell({ code, selected, onLink }: CodeCellProps) {
  return (
    <td className={CELL}>
      <div className="flex flex-col items-start gap-2">
        <span className="font-semibold">{code}</span>
        {onLink && (
          <Button
            size="sm"
            variant={selected ? 'secondary' : 'ghost'}
            aria-pressed={selected}
            className="aria-pressed:border-border-accent"
            leadingIcon={<Link2 aria-hidden />}
            onClick={onLink}
          >
            연결
          </Button>
        )}
      </div>
    </td>
  );
}

export interface PrdTableRowProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  table: PrdTableKey;
  row: TableRowView;
  number: number;
  /** 방금 더한 행이면 첫 입력칸에 커서(PRD-8) */
  focusFirst: boolean;
  /** 요구사항 행만: 고른 행인지 · `연결`을 누를 때 */
  selected?: boolean;
  onLink?: () => void;
  onDelete: () => void;
}

/** 표 행 하나: 칸 입력 + (요구사항) ID · `연결` + 행 끝 `×` */
export function PrdTableRow({
  doc,
  undoOrigin,
  table,
  row,
  number,
  focusFirst,
  selected = false,
  onLink,
  onDelete,
}: PrdTableRowProps) {
  const columns = PRD_TABLE_COLUMNS[table];
  const editable = columns.filter((column) => column !== CODE_COLUMN);
  return (
    <tr
      className={cx(
        'group border-b border-border last:border-b-0',
        selected && 'bg-surface-selected',
      )}
    >
      {editable.length < columns.length && (
        <CodeCell
          code={row.cells.code ?? ''}
          selected={selected}
          onLink={onLink}
        />
      )}
      {editable.map((column, index) => (
        <td key={column} className={CELL}>
          <PrdCellInput
            doc={doc}
            undoOrigin={undoOrigin}
            rowId={row.id}
            rowNumber={number}
            column={column}
            value={row.cells[column] ?? ''}
            autoFocus={focusFirst && index === 0}
            className={COLUMN_TEXT[column]}
          />
        </td>
      ))}
      <td className="w-9 px-1 py-2 align-top">
        <IconButton
          label={cellLabel(number, '삭제')}
          icon={<X aria-hidden />}
          variant="ghost"
          size="sm"
          className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
          onClick={onDelete}
        />
      </td>
    </tr>
  );
}
