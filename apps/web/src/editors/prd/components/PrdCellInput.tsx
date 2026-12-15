import { setPrdCell } from '@polaris/doc-model';
import { PRD_COLUMN_LABELS, type PrdColumn } from '@polaris/schema';
import type * as Y from 'yjs';
import { cellLabel } from '@/editors/prd/lib/prd-table-config';
import type { UndoOrigin } from '@/shared/undo';
import { cx } from '@/ui';

export interface PrdCellInputProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  rowId: string;
  rowNumber: number;
  column: PrdColumn;
  value: string;
  autoFocus?: boolean;
  className?: string;
}

/** 표 칸 하나(PRD-9). 글자에 맞춰 높이가 늘고, 입력은 즉시 문서에 들어가 ⌘Z로 되돌린다 */
export function PrdCellInput({
  doc,
  undoOrigin,
  rowId,
  rowNumber,
  column,
  value,
  autoFocus,
  className,
}: PrdCellInputProps) {
  return (
    <textarea
      aria-label={cellLabel(rowNumber, PRD_COLUMN_LABELS[column])}
      rows={1}
      autoFocus={autoFocus}
      className={cx(
        'field-sizing-content block w-full resize-none bg-transparent text-text outline-none placeholder:text-text-placeholder',
        className,
      )}
      value={value}
      onChange={(event) =>
        setPrdCell(doc, { rowId, column }, event.target.value, undoOrigin)
      }
    />
  );
}
