import type { ScreenNodeView, ScreenPoint } from '@polaris/doc-model';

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

const COPY_PREVIEW_PREFIX = 'copy-preview:';

/** 복제 끌기 미리보기 복사본 id. 문서에는 없고 이 화면에만 그린다 */
export const copyPreviewId = (id: string): string =>
  `${COPY_PREVIEW_PREFIX}${id}`;

/**
 * Option/Alt 복제 끌기 미리보기(CV-12 · 결정 10): 원본은 제자리에 두고, 옮긴 칸을 덮은 복사본(하위 레이어 포함)을
 * 맨 뒤(맨 위)에 더한다. 놓으면 문서에 진짜 복사본이 생긴다
 */
export function applyCopyPreview(
  nodes: readonly ScreenNodeView[],
  preview: Preview,
): readonly ScreenNodeView[] {
  if (preview.size === 0) {
    return nodes;
  }
  const copied = new Set<string>();
  const copies: ScreenNodeView[] = [];
  for (const node of nodes) {
    const { parent } = node;
    const copyParent =
      parent !== null && copied.has(parent) ? copyPreviewId(parent) : null;
    const patch = preview.get(node.id);
    if (copyParent !== null || patch) {
      copied.add(node.id);
      copies.push({
        ...node,
        ...patch,
        id: copyPreviewId(node.id),
        parent: copyParent ?? parent,
      });
    }
  }
  return [...nodes, ...copies];
}

/** 쓰는 자리 · 크기 정밀도(소수 둘째 자리, 선 점과 같음). 가이드에 붙은 값이 더하기 오차 없이 정확히 남는다 */
const PRECISION = 100;

/** 문서에 쓸 자리 · 크기를 소수 둘째 자리로 */
export function rounded(
  rect: Omit<NodePatch, 'points'>,
): Omit<NodePatch, 'points'> {
  return Object.fromEntries(
    Object.entries(rect).map(([key, value]) => [
      key,
      Math.round(value * PRECISION) / PRECISION,
    ]),
  );
}
