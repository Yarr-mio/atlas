import { addPrdRow, deletePrdRow } from '@polaris/doc-model';
import { PRD_SECTIONS, type PrdTableKey } from '@polaris/schema';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import type * as Y from 'yjs';
import { DeleteRowDialog } from '@/editors/prd/DeleteRowDialog';
import { ADD_ROW_LABEL, SELECT_TABLE } from '@/editors/prd/prd-table-config';
import { PrdTableHead } from '@/editors/prd/PrdTableHead';
import { PrdTableRow } from '@/editors/prd/PrdTableRow';
import { useDocSelector } from '@/shared/collab';
import type { UndoOrigin } from '@/shared/undo';
import { Button } from '@/ui';

function AddRowButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <Button
      variant="ghost"
      size="sm"
      className="text-text-accent"
      leadingIcon={<Plus aria-hidden />}
      onClick={onClick}
    >
      {label}
    </Button>
  );
}

export interface PrdTableProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  table: PrdTableKey;
  /** 요구사항 표만: 고른 행 · 행을 고를 때(`연결` · 요구사항 추가, PRD-11 · PRD+1) */
  selectedId?: string | null;
  onSelect?: (rowId: string) => void;
}

/** 대상 사용자 · 기능 요구사항 · 리스크 표(PRD-8 · 9 · 10) */
export function PrdTable({
  doc,
  undoOrigin,
  table,
  selectedId = null,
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
        <div className="w-full overflow-hidden rounded-control border border-border">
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
