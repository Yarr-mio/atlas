import type { PolicyTableView } from '@polaris/doc-model';
import { useMemo, useState } from 'react';
import type { TableCardState } from '@/editors/policy/hooks/table-card-context';
import {
  type CellRef,
  selectionBox,
} from '@/editors/policy/lib/table-selection';
import { useResize } from '@/editors/policy/hooks/use-resize';
import { useTableCommands } from '@/editors/policy/hooks/use-table-commands';
import { useTableSelection } from '@/editors/policy/hooks/use-table-selection';

/** 표 카드 화면 상태(선택 · 편집 중 셀 · 이름 바꾸는 열 · 크기 끌기)를 모은다 */
export function useTableCardState(table: PolicyTableView): TableCardState {
  const commands = useTableCommands(table.id);
  const selection = useTableSelection();
  const [editing, setEditing] = useState<CellRef | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const resize = useResize();
  const box = useMemo(
    () => selectionBox(table, selection.selection),
    [table, selection.selection],
  );
  return useMemo(
    () => ({
      table,
      commands,
      selection,
      box,
      editing,
      setEditing,
      renaming,
      setRenaming,
      resizePreview: resize.preview,
      startResize: resize.start,
    }),
    [
      table,
      commands,
      selection,
      box,
      editing,
      renaming,
      resize.preview,
      resize.start,
    ],
  );
}
