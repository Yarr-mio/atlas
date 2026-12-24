import { PRD_TABLE_COLUMNS, type PrdTableKey } from '@polaris/schema';
import { Link2, X } from 'lucide-react';
import { useRevealRow } from '@/editors/prd/hooks/use-reveal-row';
import type * as Y from 'yjs';
import { useBlockComments } from '@/editors/blocks';
import type { FollowRequest } from '@/editors/links';
import { ContractBadges } from '@/editors/links/panel';
import { PrdCellInput } from '@/editors/prd/components/PrdCellInput';
import { RowCommentButton } from '@/editors/prd/components/RowCommentButton';
import { RowCommentPanel } from '@/editors/prd/components/RowCommentPanel';
import {
  cellLabel,
  COLUMN_TEXT,
  LAST_CELL_GUTTER,
  type TableRowView,
} from '@/editors/prd/lib/prd-table-config';
import type { UndoOrigin } from '@/shared/undo';
import { Button, cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

/** FR ID 칸: 자동 번호라 글자로만 보이고, 아래에 `연결` 버튼(PRD-11) */
const CODE_COLUMN = 'code';
/** 요구사항 `기능` 칸: 아래에 이은 API · 테이블이 바뀌었다는 배지(CD-9). 이 칸은 요구사항 표에만 있다 */
const FEATURE_COLUMN = 'title';
const CELL = cx(
  'border-r border-border px-3 py-2.5 align-top last:relative last:border-r-0',
  LAST_CELL_GUTTER,
);

/**
 * 행 삭제 `×`(20px, W4-D4): 마지막 칸 오른쪽 여백 안(오른쪽 4 · 위 10)에 두어 칸 내용을 가리지 않는다.
 * 행 hover · 포커스 때만 보이고, 숨어 있어도 Tab으로 닿는다(opacity)
 */
function RowDeleteButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        'absolute top-2.5 right-1 inline-flex size-5 items-center justify-center rounded-sm border border-border-subtle bg-surface text-icon opacity-0 shadow-card group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-surface-hover [&_svg]:size-3',
        FOCUS_RING,
      )}
      onClick={onClick}
    >
      <X aria-hidden />
    </button>
  );
}

interface CodeCellProps {
  rowId: string;
  code: string;
  selected: boolean;
  onLink?: () => void;
}

function CodeCell({ rowId, code, selected, onLink }: CodeCellProps) {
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
        <RowCommentButton itemKey={rowId} />
      </div>
    </td>
  );
}

/** 고른 행은 강조, 댓글 창이 열린 행은 가림막 위로 띄운다(CM-4a) */
function rowClass(selected: boolean, commentFocused: boolean): string {
  return cx(
    'group border-b border-border last:border-b-0',
    selected && 'bg-surface-selected',
    commentFocused && 'relative z-comment-target bg-surface',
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
  /** 연결 따라가기로 이 행을 고른 요청. 요청마다 화면 가운데로 스크롤한다 */
  reveal?: FollowRequest;
  onLink?: () => void;
  onDelete: () => void;
}

/** 표 행 하나: 칸 입력 + (요구사항) ID · `연결` + 마지막 칸 여백의 `×` */
export function PrdTableRow({
  doc,
  undoOrigin,
  table,
  row,
  number,
  focusFirst,
  selected = false,
  reveal,
  onLink,
  onDelete,
}: PrdTableRowProps) {
  const rowRef = useRevealRow(reveal);
  const commentFocused = useBlockComments()?.focusRow === row.id;
  const columns = PRD_TABLE_COLUMNS[table];
  const editable = columns.filter((column) => column !== CODE_COLUMN);
  return (
    <>
      <tr ref={rowRef} className={rowClass(selected, commentFocused)}>
        {editable.length < columns.length && (
          <CodeCell
            rowId={row.id}
            code={row.cells.code ?? ''}
            selected={selected}
            onLink={onLink}
          />
        )}
        {editable.map((column, index) => {
          const last = index === editable.length - 1;
          return (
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
              {column === FEATURE_COLUMN && <ContractBadges itemKey={row.id} />}
              {last && (
                <RowDeleteButton
                  label={cellLabel(number, '삭제')}
                  onClick={onDelete}
                />
              )}
            </td>
          );
        })}
      </tr>
      <RowCommentPanel rowId={row.id} columns={columns.length} />
    </>
  );
}
