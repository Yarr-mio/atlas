import {
  isScreenNode,
  pinLabel,
  type ScreenDescriptionView,
  type ScreenNodeView,
} from '@polaris/doc-model';
import {
  elementTitle,
  screenTitle,
} from '@/editors/design-canvas/panel/lib/screen-title';

/** 노드가 속한 최상위 프레임(자기 자신 포함). 프레임 밖이면 null */
export function topFrameOf(
  byId: ReadonlyMap<string, ScreenNodeView>,
  id: string,
): string | null {
  let node = byId.get(id);
  while (node?.parent) {
    node = byId.get(node.parent);
  }
  return node && isScreenNode(node) ? node.id : null;
}

/** 디스크립션 이름: "디스크립션 01 · 제목" 또는 "화면 디스크립션 · 제목" */
export function descriptionLabel(description: ScreenDescriptionView): string {
  const head =
    description.number === null
      ? '화면 디스크립션'
      : `디스크립션 ${pinLabel(description.number)}`;
  return `${head} · ${description.title || '제목 없음'}`;
}

/** 노드 이름: 화면이면 화면 이름, 요소면 요소 이름 */
export function nodeLabel(node: ScreenNodeView): string {
  return isScreenNode(node) ? screenTitle(node) : elementTitle(node);
}

/** 기능 명세가 쓰이는 대상(화면 · 요소 · 디스크립션) 이름. 모르면 빈 글 */
export function targetLabel(
  id: string,
  byId: ReadonlyMap<string, ScreenNodeView>,
  descriptions: readonly ScreenDescriptionView[],
): string {
  const node = byId.get(id);
  if (node) {
    return nodeLabel(node);
  }
  const description = descriptions.find((each) => each.id === id);
  return description ? descriptionLabel(description) : '';
}

/** 같은 최상위 프레임 안(프레임 밖이면 프레임 밖끼리) 핀을 붙일 수 있는 요소. exclude는 뺀다 */
export function elementsBeside(
  nodes: readonly ScreenNodeView[],
  id: string,
  exclude: string,
): ScreenNodeView[] {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const frame = topFrameOf(byId, id);
  return nodes.filter(
    (node) =>
      node.id !== exclude &&
      !isScreenNode(node) &&
      topFrameOf(byId, node.id) === frame,
  );
}
