import type { PolicyRowView } from '@polaris/doc-model';
import { CanvasDropZone } from '@/editors/canvas';
import { rowLine } from '@/editors/policy/lib/grid-layout';
import { rowDropHandle } from '@/editors/policy/relations/lib/relation-connection';

/** 첫 격자 줄부터 마지막 줄까지(행 번호 · 칸 · 연결점 칸 전부) */
const FULL_ROW = '1 / -1';

export interface RowDropZoneProps {
  row: PolicyRowView;
  index: number;
}

/**
 * 행 관계를 놓는 자리(POL-8 · 결정 11): 끄는 선을 행 번호 · 칸 어디에 놓아도 이 행으로 잇는다.
 * 칸 위에 그리되 행 연결점(○)보다는 아래에 오도록 격자에서 칸과 연결점 칸 사이에 둔다
 */
export function RowDropZone({ row, index }: RowDropZoneProps) {
  return (
    <div
      style={{ gridRow: rowLine(index), gridColumn: FULL_ROW }}
      className="pointer-events-none relative"
    >
      <CanvasDropZone id={rowDropHandle(row.id)} />
    </div>
  );
}
