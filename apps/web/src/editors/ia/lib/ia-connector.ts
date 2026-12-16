import type { CanvasNodeView } from '@polaris/doc-model';
import {
  IA_INDENT,
  IA_NODE_HEIGHT,
  IA_NODE_WIDTH,
  IA_ROW_GAP,
} from '@/editors/ia/lib/ia-config';
import { HALF } from '@/shared/geometry';

/**
 * 상위와 잇는 계층선(C02), 자기 상자 왼쪽 위 기준 SVG 경로.
 * 최상위의 하위(열)는 상위 아래 가로줄에서 내려오고, 목록 항목은 상위 왼쪽 세로줄에서 들어온다
 */
export function connectorPath(
  own: CanvasNodeView,
  parent: CanvasNodeView,
  parentIsTop: boolean,
): string {
  const parentBottom = parent.y + IA_NODE_HEIGHT - own.y;
  if (parentIsTop) {
    const middle = IA_NODE_WIDTH / HALF;
    const bus = -IA_ROW_GAP / HALF;
    const parentMiddle = parent.x + IA_NODE_WIDTH / HALF - own.x;
    return `M ${middle} 0 V ${bus} H ${parentMiddle} V ${parentBottom}`;
  }
  const trunk = parent.x + IA_INDENT / HALF - own.x;
  return `M ${trunk} ${parentBottom} V ${IA_NODE_HEIGHT / HALF} H 0`;
}
