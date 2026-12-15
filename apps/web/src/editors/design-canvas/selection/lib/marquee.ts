import type { ScreenNodeView } from '@polaris/doc-model';
import {
  type Box,
  intersects,
} from '@/editors/design-canvas/selection/lib/geometry';

/**
 * 범위 선택(CV-10)이 고를 노드: 끌기를 시작한 곳의 바로 아래 노드만(캔버스면 최상위, 화면 프레임 안이면 그 프레임의 자식) 중
 * 범위에 닿은 것. 피그마처럼 한 단계만 고른다
 */
export function marqueeTargets(
  nodes: readonly ScreenNodeView[],
  boxes: ReadonlyMap<string, Box>,
  range: Box,
  scope: string | null,
): string[] {
  return nodes
    .filter((node) => node.parent === scope)
    .filter((node) => {
      const box = boxes.get(node.id);
      return box !== undefined && intersects(box, range);
    })
    .map((node) => node.id);
}
