import type { PolicyRowView } from '@polaris/doc-model';
import { PolicyRelationKind } from '@polaris/schema';
import { CanvasHandle, CanvasHandleSide } from '@/editors/canvas';
import { rowLine } from '@/editors/policy/lib/grid-layout';
import { RelationPickButton } from '@/editors/policy/relations/components/RelationPickButton';

export interface RowEdgeCellProps {
  row: PolicyRowView;
  index: number;
  line: number;
}

/** 행 오른쪽 연결점(○, 연결점 id = 행 id). 끌거나 두 연결점을 차례로 누르면 행 관계(POL-8) */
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
      <RelationPickButton
        target={{ kind: PolicyRelationKind.enum.row, id: row.id }}
        label={`${index + 1}행 연결점`}
      />
    </div>
  );
}
