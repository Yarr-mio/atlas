import { type PolicyTableView, selectPolicyTable } from '@polaris/doc-model';
import { type FocusEvent, useCallback } from 'react';
import type * as Y from 'yjs';
import { AddRowButton } from '@/editors/policy/AddRowButton';
import { gridKeyHandler } from '@/editors/policy/grid-keys';
import { usePolicyEditor } from '@/editors/policy/policy-editor-context';
import { cardToneClass } from '@/editors/policy/policy-tones';
import { PolicyGrid } from '@/editors/policy/PolicyGrid';
import { selectionActions } from '@/editors/policy/selection-actions';
import { SelectionActionBar } from '@/editors/policy/SelectionActionBar';
import { TableCardContext } from '@/editors/policy/table-card-context';
import { TableHeader } from '@/editors/policy/TableHeader';
import { CARD_ATTRIBUTE } from '@/editors/policy/use-resize';
import { useTableCardState } from '@/editors/policy/use-table-card-state';
import { useDocSelector } from '@/shared/collab';
import { cx } from '@/ui';

function TableCardBody({ table }: { table: PolicyTableView }) {
  const state = useTableCardState(table);
  const { commands, selection, setEditing, setRenaming } = state;
  const { actions, remove } = selectionActions({
    table,
    selection: selection.selection,
    commands,
    clear: selection.clear,
    rename: setRenaming,
  });
  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      selection.clear();
    }
  };
  const addRow = () => {
    const rowId = commands.addRow();
    const first = table.columns[0];
    if (rowId && first) {
      selection.clear();
      setEditing({ rowId, columnId: first.id });
    }
  };

  return (
    <TableCardContext value={state}>
      <div
        {...{ [CARD_ATTRIBUTE]: '' }}
        data-testid="policy-table"
        onBlur={handleBlur}
        className={cx(
          'relative rounded-card border border-border shadow-card',
          cardToneClass(table.fillTone, table.textTone),
        )}
      >
        <SelectionActionBar actions={actions} />
        <TableHeader table={table} commands={commands} />
        <PolicyGrid onKeyDown={gridKeyHandler(remove, selection.clear)} />
        <AddRowButton onAdd={addRow} />
      </div>
    </TableCardContext>
  );
}

/** 캔버스 노드 하나 = 정책 표 카드(C03). 표가 지워졌으면 아무것도 그리지 않는다 */
export function PolicyTableCard({ tableId }: { tableId: string }) {
  const { doc } = usePolicyEditor();
  const select = useCallback(
    (current: Y.Doc) => selectPolicyTable(current, tableId),
    [tableId],
  );
  const table = useDocSelector(doc, select);
  return table ? <TableCardBody table={table} /> : null;
}
