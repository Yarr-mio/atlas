import type { PolicyRowView } from '@polaris/doc-model';
import { CanvasHandle, CanvasHandleSide } from '@/editors/canvas';
import { rowLine } from '@/editors/policy/grid-layout';

export interface RowEdgeCellProps {
  row: PolicyRowView;
  index: number;
  line: number;
}

/** 행 오른쪽 연결점(○) 자리. 선 만들기는 W04-06이 onConnect로 잇는다 */
export function RowEdgeCell({ row, index, line }: RowEdgeCellProps) {
  return (
    <div
      style={{ gridRow: rowLine(index), gridColumn: line }}
      className="relative border-b border-border-subtle"
    >
      <CanvasHandle
        id={row.id}
        side={CanvasHandleSide.Right}
        label={`${index + 1}행 연결점`}
      />
    </div>
  );
}
