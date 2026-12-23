import { addPrdRow, deletePrdRow } from '@polaris/doc-model';
import { PRD_SECTIONS, type PrdTableKey } from '@polaris/schema';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import type * as Y from 'yjs';
import type { FollowRequest } from '@/editors/links';
import { DeleteRowDialog } from '@/editors/prd/components/DeleteRowDialog';
import {
  ADD_ROW_LABEL,
  SELECT_TABLE,
} from '@/editors/prd/lib/prd-table-config';
import { PrdTableHead } from '@/editors/prd/components/PrdTableHead';
import { PrdTableRow } from '@/editors/prd/components/PrdTableRow';
import { useDocSelector } from '@/shared/collab';
import type { UndoOrigin } from '@/shared/undo';
import { cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

/** 표 아래 `＋ 사용자 추가` 같은 글자 버튼(C01: accent 글자, W4-D5) */
function AddRowButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={cx(
        'inline-flex h-7 items-center gap-1 rounded-control px-1 text-body-sm font-medium text-text-accent hover:bg-surface-hover [&_svg]:size-4',
        FOCUS_RING,
      )}
      onClick={onClick}
    >
      <Plus aria-hidden />
      {label}
    </button>
  );
}

export interface PrdTableProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  table: PrdTableKey;
  /** 요구사항 표만: 고른 행 · 행을 고를 때(`연결` · 요구사항 추가, PRD-11 · PRD+1) */
  selectedId?: string | null;
  /** 연결 따라가기 요청: 그 행을 화면에 보이게 스크롤한다(TR-2) */
  reveal?: FollowRequest;
  onSelect?: (rowId: string) => void;
}

/** 대상 사용자 · 기능 요구사항 · 리스크 표(PRD-8 · 9 · 10) */
export function PrdTable({
  doc,
  undoOrigin,
  table,
  selectedId = null,
  reveal,
  onSelect,
}: PrdTableProps) {
  const rows = useDocSelector(doc, SELECT_TABLE[table]);
  const [added, setAdded] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const add = () => {
    const id = addPrdRow(doc, table, undoOrigin);
    setAdded(id);
    onSelect?.(id);
  };
  const confirmDelete = () => {
    if (deleting !== null) {
      deletePrdRow(doc, deleting, undoOrigin);
    }
    setDeleting(null);
  };

  return (
    <div className="flex flex-col items-start gap-2">
      {rows.length > 0 && (
        <div className="relative w-full overflow-hidden rounded-control border border-border">
          <table className="w-full table-fixed border-collapse text-body-sm">
            <caption className="sr-only">{PRD_SECTIONS[table].title}</caption>
            <PrdTableHead table={table} />
            <tbody>
              {rows.map((row, index) => (
                <PrdTableRow
                  key={row.id}
                  doc={doc}
                  undoOrigin={undoOrigin}
                  table={table}
                  row={row}
                  number={index + 1}
                  focusFirst={row.id === added}
                  selected={row.id === selectedId}
                  reveal={row.id === reveal?.itemId ? reveal : undefined}
                  onLink={onSelect && (() => onSelect(row.id))}
                  onDelete={() => setDeleting(row.id)}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
      <AddRowButton label={ADD_ROW_LABEL[table]} onClick={add} />
      <DeleteRowDialog
        open={deleting !== null}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
