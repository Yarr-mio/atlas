import {
  screenAbsolutePosition,
  type ScreenClick,
  screenClickAction,
  screenDescendants,
  type ScreenNodeView,
} from '@polaris/doc-model';
import { ScreenClickAction } from '@polaris/schema';
import { screenTitle } from '@/editors/design-canvas/lib/node-title';

/** 동작이 있는 클릭(이동 · 뒤로) */
export type PreviewClick = Exclude<
  ScreenClick,
  { action: typeof ScreenClickAction.enum.none }
>;

/** 클릭 동작이 있는 요소 자리(PV-2). 상자는 카드 프레임 왼쪽 위 기준 */
export interface PreviewHotspot {
  readonly node: ScreenNodeView;
  readonly click: PreviewClick;
  /** 알약에 쓸 갈 곳: 이동할 화면 이름 또는 `뒤로` */
  readonly destination: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

const BACK_LABEL = '뒤로';

const isAction = (click: ScreenClick): click is PreviewClick =>
  click.action !== ScreenClickAction.enum.none;

/**
 * 카드 프레임 안에서 클릭 동작이 있는 요소들, 레이어 순서(뒤 → 앞). 위치는 절대 위치에서 프레임 위치를 빼
 * 프레임 왼쪽 위 기준으로 바꾼다
 */
export function previewHotspots(
  nodes: readonly ScreenNodeView[],
  frameId: string,
): PreviewHotspot[] {
  const inside = screenDescendants(nodes, frameId);
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const origin = screenAbsolutePosition(nodes, frameId);
  const offset = (node: ScreenNodeView) => {
    const at = screenAbsolutePosition(nodes, node.id);
    return { x: at.x - origin.x, y: at.y - origin.y };
  };
  const destination = (click: PreviewClick) => {
    const target =
      click.action === ScreenClickAction.enum.navigate
        ? byId.get(click.target)
        : undefined;
    return target ? screenTitle(target) : BACK_LABEL;
  };
  return nodes.flatMap((node) => {
    const click = inside.has(node.id)
      ? screenClickAction(nodes, node.id)
      : null;
    return click && isAction(click)
      ? [
          {
            node,
            click,
            destination: destination(click),
            ...offset(node),
            width: node.width,
            height: node.height,
          },
        ]
      : [];
  });
}
