import {
  roundScreenValue,
  type ScreenNodeView,
  type ScreenPoint,
} from '@polaris/doc-model';

/** 끄는 동안 바뀐 칸(부모 기준). 놓으면 문서에 쓰고 비운다 */
export type NodePatch = Partial<
  Pick<ScreenNodeView, 'x' | 'y' | 'width' | 'height'>
> & { readonly points?: readonly ScreenPoint[] };

/** 노드 id → 바뀐 칸. 이 화면에만 보이고 팀원에게는 놓은 뒤 문서로 간다 */
export type Preview = ReadonlyMap<string, NodePatch>;

export const NO_PREVIEW: Preview = new Map();

/** 레이어 노드에 끄는 중 바뀐 칸을 덮는다. 바뀌지 않은 노드는 같은 객체 */
export function applyPreview(
  nodes: readonly ScreenNodeView[],
  preview: Preview,
): readonly ScreenNodeView[] {
  if (preview.size === 0) {
    return nodes;
  }
  return nodes.map((node) => {
    const patch = preview.get(node.id);
    return patch ? { ...node, ...patch } : node;
  });
}

type RectPatch = Omit<NodePatch, 'points'>;

/** 문서에 쓸 자리 · 크기를 소수 둘째 자리로(문서 모델과 같은 정밀도). 가이드에 붙은 값이 더하기 오차 없이 정확히 남는다 */
export function rounded<T extends RectPatch>(rect: T): T {
  return Object.fromEntries(
    Object.entries(rect).map(([key, value]) => [key, roundScreenValue(value)]),
  ) as T;
}
