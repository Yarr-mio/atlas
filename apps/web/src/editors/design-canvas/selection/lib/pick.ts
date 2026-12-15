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

/** 지금 고른 노드들의 부모(지금 들어와 있는 단계) */
function levelsOf(
  byId: ReadonlyMap<string, ScreenNodeView>,
  selected: ReadonlySet<string>,
): Set<string | null> {
  return new Set([...selected].map((id) => byId.get(id)?.parent ?? null));
}

/**
 * 누른 노드 → 고를 노드(CV-11): ⌘/Ctrl이면 가장 안쪽 레이어를 바로, 아니면 그룹을 거슬러 올라가되
 * 지금 들어와 있는 단계(고른 것의 부모)에서 멈춘다. 그룹 안 하나를 고른 채 같은 그룹 안 다른 것을 누르면 그것을 고른다
 */
export function pickOf(
  byId: ReadonlyMap<string, ScreenNodeView>,
  id: string,
  { deep, selected }: { deep: boolean; selected: ReadonlySet<string> },
): string {
  if (deep) {
    return id;
  }
  const levels = levelsOf(byId, selected);
  let picked = id;
  for (
    let parent = parentOf(byId, picked);
    parent?.type === ScreenNodeType.enum.group &&
    !levels.has(byId.get(picked)?.parent ?? null);
    parent = parentOf(byId, picked)
  ) {
    picked = parent.id;
  }
  return picked;
}

/**
 * 더블클릭으로 한 단계 안쪽(CV-11): 누른 노드의 조상 중 고른 그룹 · 프레임이 있으면 그 바로 아래(누른 노드 쪽) 자식.
 * 없으면 undefined(그대로)
 */
export function stepInto(
  byId: ReadonlyMap<string, ScreenNodeView>,
  selected: ReadonlySet<string>,
  hit: string,
): string | undefined {
  let child = byId.get(hit);
  for (
    let parent = child ? parentOf(byId, child.id) : undefined;
    parent;
    parent = parentOf(byId, parent.id)
  ) {
    if (selected.has(parent.id) && child) {
      return child.id;
    }
    child = parent;
  }
  return undefined;
}

/** Enter(CV-11): 고른 그룹 · 프레임의 바로 아래 자식 모두. 자식이 없으면 undefined(그대로) */
export function childrenOf(
  nodes: readonly ScreenNodeView[],
  selected: ReadonlySet<string>,
): Set<string> | undefined {
  const children = nodes.filter(
    (node) => node.parent !== null && selected.has(node.parent),
  );
  return children.length > 0
    ? new Set(children.map((node) => node.id))
    : undefined;
}

/** Shift+Enter(CV-11): 고른 것들의 부모. 모두 최상위면 undefined(그대로) */
export function parentsOf(
  byId: ReadonlyMap<string, ScreenNodeView>,
  selected: ReadonlySet<string>,
): Set<string> | undefined {
  const parents = [...levelsOf(byId, selected)].filter(
    (parent): parent is string => parent !== null,
  );
  return parents.length > 0 ? new Set(parents) : undefined;
}
