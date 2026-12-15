import type { ScreenNodeView } from '@polaris/doc-model';
import { ScreenNodeType } from '@polaris/schema';

/**
 * 누른 노드 → 고를 노드: 그룹 안 요소를 누르면 가장 바깥 그룹(프레임 안에서)을 고른다(피그마와 같음).
 * 그룹 안 바로 고르기는 W06-06
 */
export function selectableOf(
  byId: ReadonlyMap<string, ScreenNodeView>,
  id: string,
): string {
  let picked = id;
  for (
    let parent = parentOf(byId, id);
    parent?.type === ScreenNodeType.enum.group;
    parent = parentOf(byId, parent.id)
  ) {
    picked = parent.id;
  }
  return picked;
}

function parentOf(
  byId: ReadonlyMap<string, ScreenNodeView>,
  id: string,
): ScreenNodeView | undefined {
  const parent = byId.get(id)?.parent;
  return parent === null || parent === undefined ? undefined : byId.get(parent);
}

/**
 * 최상위 프레임의 빈 배경인지: 자식이 있는 화면 프레임 안 빈 곳은 캔버스처럼 다룬다(누르면 해제, 끌면 그 프레임 자식 범위 선택).
 * 화면 프레임은 이름표 · 레이어 열로 고르고, 자식이 없으면 배경을 눌러도 고른다
 */
export function isScreenBackground(
  nodes: readonly ScreenNodeView[],
  node: ScreenNodeView,
): boolean {
  return (
    node.type === ScreenNodeType.enum.frame &&
    node.parent === null &&
    nodes.some((child) => child.parent === node.id)
  );
}

/** Shift로 고르기: 있으면 빼고 없으면 더한다 */
export function toggled(
  current: ReadonlySet<string>,
  ids: readonly string[],
): Set<string> {
  const next = new Set(current);
  for (const id of ids) {
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
  }
  return next;
}
