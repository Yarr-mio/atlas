import type {
  ScreenNodeView,
  ScreenPastePlace,
  ScreenPoint,
} from '@polaris/doc-model';
import { type ScreenClip, ScreenNodeType } from '@polaris/schema';
import { unionBox } from '@/editors/design-canvas/selection';
import { frameAt } from '@/editors/design-canvas/tools';
import { HALF } from '@/shared/geometry';

/** ⌘V · ⌘D가 원본에서 비켜 놓는 거리(캔버스 px) */
export const PASTE_OFFSET: ScreenPoint = { x: 16, y: 16 };

/**
 * 붙여 넣을 자리(R-6): here가 있으면(여기에 붙여넣기) 묶음 왼쪽 위를 그 점에, 없으면 원래 자리에서 PASTE_OFFSET만큼.
 * 부모는 놓인 묶음 가운데의 가장 안쪽 보이는 프레임(끌어 옮기기와 같은 규칙). 화면(프레임)이 들었으면 최상위
 */
export function pastePlace(
  nodes: readonly ScreenNodeView[],
  clip: ScreenClip,
  here?: ScreenPoint,
): ScreenPastePlace {
  const roots = clip.nodes.filter((node) => node.parent === null);
  const box = unionBox(roots) ?? { x: 0, y: 0, width: 0, height: 0 };
  const offset = here ? { x: here.x - box.x, y: here.y - box.y } : PASTE_OFFSET;
  if (roots.some((node) => node.type === ScreenNodeType.enum.frame)) {
    return { parent: null, offset };
  }
  const center = {
    x: box.x + offset.x + box.width / HALF,
    y: box.y + offset.y + box.height / HALF,
  };
  return { parent: frameAt(nodes, center).parent, offset };
}
