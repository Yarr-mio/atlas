import {
  screenAbsolutePosition,
  screenDescendants,
  type ScreenNodeView,
} from '@polaris/doc-model';
import type { PinBox } from '@/editors/canvas';

export interface PreviewBox extends PinBox {
  readonly id: string;
}

/**
 * 카드 프레임과 그 안 요소들의 상자, 레이어 순서(뒤 → 앞). 좌표는 프레임 왼쪽 위 기준에 배율을 곱한 무대 px.
 * 미리보기 댓글 핀(PV-4)의 자리 · 누른 요소 찾기에 쓴다
 */
export function previewBoxes(
  nodes: readonly ScreenNodeView[],
  frameId: string,
  scale: number,
): PreviewBox[] {
  const inside = screenDescendants(nodes, frameId);
  const origin = screenAbsolutePosition(nodes, frameId);
  return nodes
    .filter((node) => node.id === frameId || inside.has(node.id))
    .map((node) => {
      const at = screenAbsolutePosition(nodes, node.id);
      return {
        id: node.id,
        x: (at.x - origin.x) * scale,
        y: (at.y - origin.y) * scale,
        width: node.width * scale,
        height: node.height * scale,
      };
    });
}
