import type { CellBox, PolicyTableView } from '@polaris/doc-model';
import { createContext, useContext } from 'react';
import type { CellRef } from '@/editors/policy/lib/table-selection';
import type { TableCommands } from '@/editors/policy/hooks/use-table-commands';
import type {
  ResizePreview,
  useResize,
} from '@/editors/policy/hooks/use-resize';
import type { TableSelectionControls } from '@/editors/policy/hooks/use-table-selection';

/** 표 카드 하나의 화면 상태. 격자 칸 컴포넌트가 읽는다 */
export interface TableCardState {
  readonly table: PolicyTableView;
  readonly commands: TableCommands;
  readonly selection: TableSelectionControls;
  /** 지금 선택이 덮는 사각형 */
  readonly box: CellBox | null;
  readonly editing: CellRef | null;
  readonly setEditing: (cell: CellRef | null) => void;
  readonly renaming: string | null;
  readonly setRenaming: (columnId: string | null) => void;
  readonly resizePreview: ResizePreview | null;
  readonly startResize: ReturnType<typeof useResize>['start'];
}

export const TableCardContext = createContext<TableCardState | null>(null);

export function useTableCard(): TableCardState {
  const value = useContext(TableCardContext);
  if (!value) {
    throw new Error('TableCardContext 밖에서 표 칸을 그렸다');
  }
  return value;
}
