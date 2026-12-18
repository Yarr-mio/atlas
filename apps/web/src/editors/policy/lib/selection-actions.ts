import {
  canMergeBox,
  type CellBox,
  mergesIn,
  type PolicyTableView,
} from '@polaris/doc-model';
import {
  cellRangeOf,
  idsIn,
  SelectionKind,
  selectionBox,
  type TableSelection,
} from '@/editors/policy/lib/table-selection';
import type { TableCommands } from '@/editors/policy/hooks/use-table-commands';

/** 선택 동작 막대(POL-22 · 23)의 이름. 화면 맞춤이 막대 자리를 찾을 때도 쓴다 */
export const SELECTION_BAR_LABEL = '선택 동작';

/** 선택 동작 막대의 버튼 하나 */
export interface SelectionAction {
  readonly label: string;
  readonly run: () => void;
  readonly disabled?: boolean;
  readonly danger?: boolean;
}

export interface SelectionActionsInput {
  table: PolicyTableView;
  selection: TableSelection | null;
  commands: TableCommands;
  /** 선택을 지운다(행 · 열을 지운 뒤) */
  clear: () => void;
  /** 열 이름 변경 시작(POL-25) */
  rename: (columnId: string) => void;
  /** 행 삭제(POL-13 연결 확인을 거친다) */
  deleteRows: (ids: readonly string[], done: () => void) => void;
}

export interface SelectionActions {
  readonly actions: readonly SelectionAction[];
  /** Delete · Backspace: 행 · 열은 지우고 셀은 값만 지운다 */
  readonly remove: (() => void) | null;
}

const NONE: SelectionActions = { actions: [], remove: null };

function cellActions(
  input: SelectionActionsInput,
  box: CellBox,
): SelectionActions {
  const { table, selection, commands } = input;
  if (selection?.kind !== SelectionKind.Cells) {
    return NONE;
  }
  const range = cellRangeOf(selection.anchor, selection.focus);
  const clear = () => commands.clearCells(range);
  return {
    remove: clear,
    actions: [
      {
        label: '셀 병합',
        run: () => commands.merge(range),
        disabled: !canMergeBox(table.columns, box),
      },
      {
        label: '병합 해제',
        run: () => commands.unmerge(range),
        disabled: mergesIn(box, table.merges).length === 0,
      },
      { label: '셀 지우기', run: clear },
    ],
  };
}

function rowActions(
  input: SelectionActionsInput,
  box: CellBox,
): SelectionActions {
  const { table, commands, clear, deleteRows } = input;
  const ids = idsIn(table.rows, box.rowStart, box.rowEnd);
  const single = ids.length === 1 ? ids[0] : undefined;
  const remove = () => deleteRows(ids, clear);
  return {
    remove,
    actions: [
      {
        label: '위로 이동',
        run: () => single && commands.moveRow(single, box.rowStart - 1),
        disabled: !single || box.rowStart === 0,
      },
      {
        label: '아래로 이동',
        run: () => single && commands.moveRow(single, box.rowStart + 1),
        disabled: !single || box.rowEnd === table.rows.length - 1,
      },
      { label: '선택 행 삭제', run: remove, danger: true },
    ],
  };
}

function columnActions(
  input: SelectionActionsInput,
  box: CellBox,
): SelectionActions {
  const { table, commands, clear, rename } = input;
  const ids = idsIn(table.columns, box.columnStart, box.columnEnd);
  const single = ids.length === 1 ? ids[0] : undefined;
  const all = ids.length >= table.columns.length;
  const remove = () => {
    if (commands.deleteColumns(ids)) {
      clear();
    }
  };
  return {
    remove: all ? null : remove,
    actions: [
      {
        label: '왼쪽으로 이동',
        run: () => single && commands.moveColumn(single, box.columnStart - 1),
        disabled: !single || box.columnStart === 0,
      },
      {
        label: '오른쪽으로 이동',
        run: () => single && commands.moveColumn(single, box.columnStart + 1),
        disabled: !single || box.columnEnd === table.columns.length - 1,
      },
      {
        label: '열 이름 변경',
        run: () => single && rename(single),
        disabled: !single,
      },
      { label: '선택 열 삭제', run: remove, disabled: all, danger: true },
    ],
  };
}

/** 지금 선택(셀 범위 · 행 · 열)에 맞는 동작(POL-22 · 23 · 24 · 25) */
export function selectionActions(
  input: SelectionActionsInput,
): SelectionActions {
  const box = selectionBox(input.table, input.selection);
  if (!box || !input.selection) {
    return NONE;
  }
  if (input.selection.kind === SelectionKind.Rows) {
    return rowActions(input, box);
  }
  if (input.selection.kind === SelectionKind.Columns) {
    return columnActions(input, box);
  }
  return cellActions(input, box);
}
