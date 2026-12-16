import {
  SCREEN_CONTAINER_TYPES,
  SCREEN_STROKE_TYPES,
  ScreenClickAction,
  type ScreenNodeDesign,
  ScreenNodeType,
} from '@polaris/schema';
import type * as Y from 'yjs';
import {
  parseScreenPoints,
  ScreenKey,
  screenDesignOf,
  screenNodeRecords,
  type ScreenNodeRecord,
  type ScreenPoint,
} from './screens-structure.ts';
import { byPos, ItemKey, numberAt, textAt } from './structure.ts';

/** 화면이 그리는 노드. 위치는 부모 왼쪽 위 기준(최상위는 캔버스 기준) */
export interface ScreenNodeView {
  readonly id: string;
  readonly type: ScreenNodeType;
  readonly name: string;
  /** 살아 있는 프레임 · 그룹 부모. 없거나 지웠거나 고리면 null(최상위로 그린다) */
  readonly parent: string | null;
  readonly depth: number;
  /** 형제 사이 자리(0 = 맨 뒤)와 형제 수 */
  readonly index: number;
  readonly siblingCount: number;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** 디자인 속성(CV-30). 고친 칸만 있다 */
  readonly design: ScreenNodeDesign;
  /** 직선 · 화살표 · 자유선: 노드 왼쪽 위 기준 점 */
  readonly points?: readonly ScreenPoint[];
  /** 텍스트 */
  readonly text?: string;
  /** 이미지 */
  readonly asset?: string;
  /** 프레임: 화면 ID · 경로 · 시작 화면(문서에 하나, 레이어 순서 첫 프레임만) */
  readonly screenId?: string;
  readonly screenPath?: string;
  readonly start?: boolean;
  /** 저장된 클릭 동작 · 대상(CV-32). 그대로 쓰지 말고 screenClickAction으로 읽는다 */
  readonly clickAction?: 'navigate' | 'back';
  readonly clickTarget?: string;
}

interface TreeNode {
  readonly record: ScreenNodeRecord;
  readonly parent: string | null;
}

function liveContainer(
  id: string | null,
  records: ReadonlyMap<string, ScreenNodeRecord>,
): string | null {
  const parent = id === null ? undefined : records.get(id);
  return parent?.live && SCREEN_CONTAINER_TYPES.has(parent.type)
    ? parent.id
    : null;
}

function childrenMap(
  records: ReadonlyMap<string, ScreenNodeRecord>,
): Map<string | null, TreeNode[]> {
  const children = new Map<string | null, TreeNode[]>();
  const live = [...records.values()].filter((r) => r.live).sort(byPos);
  for (const record of live) {
    const parent = liveContainer(record.parent, records);
    const list = children.get(parent) ?? [];
    list.push({ record, parent });
    children.set(parent, list);
  }
  return children;
}

type Place = Pick<
  ScreenNodeView,
  'parent' | 'depth' | 'index' | 'siblingCount'
>;

function typeFields(
  record: ScreenNodeRecord,
): Partial<
  Pick<
    ScreenNodeView,
    'points' | 'text' | 'asset' | 'screenId' | 'screenPath' | 'start'
  >
> {
  const { item, type } = record;
  if (SCREEN_STROKE_TYPES.has(type)) {
    return { points: parseScreenPoints(item.get(ScreenKey.Points)) };
  }
  if (type === ScreenNodeType.enum.text) {
    return { text: textAt(item, ScreenKey.Text) };
  }
  if (type === ScreenNodeType.enum.image) {
    const asset = textAt(item, ScreenKey.Asset);
    return asset ? { asset } : {};
  }
  if (type === ScreenNodeType.enum.frame) {
    return {
      screenId: textAt(item, ScreenKey.ScreenId),
      screenPath: textAt(item, ScreenKey.ScreenPath),
      start: item.get(ScreenKey.Start) === true,
    };
  }
  return {};
}

function clickFields(
  item: ScreenNodeRecord['item'],
): Pick<ScreenNodeView, 'clickAction' | 'clickTarget'> {
  const action = ScreenClickAction.safeParse(item.get(ScreenKey.ClickAction));
  const target = textAt(item, ScreenKey.ClickTarget);
  return {
    ...(action.success && action.data !== ScreenClickAction.enum.none
      ? { clickAction: action.data }
      : {}),
    ...(target ? { clickTarget: target } : {}),
  };
}

function toView(record: ScreenNodeRecord, place: Place): ScreenNodeView {
  const { id, type, item } = record;
  return {
    id,
    type,
    name: textAt(item, ScreenKey.Name),
    ...place,
    x: numberAt(item, ItemKey.X, 0),
    y: numberAt(item, ItemKey.Y, 0),
    width: numberAt(item, ItemKey.Width, 0),
    height: numberAt(item, ItemKey.Height, 0),
    design: screenDesignOf(item),
    ...clickFields(item),
    ...typeFields(record),
  };
}

/** 시작 화면은 문서에 하나: 동시 편집으로 둘이 되면 레이어 순서 첫 프레임만 남긴다 */
function oneStart(views: ScreenNodeView[]): ScreenNodeView[] {
  let found = false;
  return views.map((view) => {
    if (!view.start) {
      return view;
    }
    if (!found) {
      found = true;
      return view;
    }
    return { ...view, start: false };
  });
}

/**
 * 살아 있는 노드를 레이어 순서로: 부모 다음에 자식, 형제는 pos 순(뒤 → 앞). 배열 순서가 곧 그리는 순서다.
 * 동시 편집으로 생긴 고리는 pos가 가장 앞인 노드를 최상위로 보고 끊는다
 */
export function selectScreenNodes(doc: Y.Doc): ScreenNodeView[] {
  const records = screenNodeRecords(doc);
  const children = childrenMap(records);
  const views: ScreenNodeView[] = [];
  const visited = new Set<string>();
  const visit = (node: TreeNode, place: Place) => {
    visited.add(node.record.id);
    views.push(toView(node.record, place));
    const kids = (children.get(node.record.id) ?? []).filter(
      (kid) => !visited.has(kid.record.id),
    );
    kids.forEach((kid, index) =>
      visit(kid, {
        parent: node.record.id,
        depth: place.depth + 1,
        index,
        siblingCount: kids.length,
      }),
    );
  };
  const roots = children.get(null) ?? [];
  roots.forEach((root, index) =>
    visit(root, { parent: null, depth: 0, index, siblingCount: roots.length }),
  );
  const cut = [...children.values()]
    .flat()
    .filter((node) => !visited.has(node.record.id))
    .sort((a, b) => byPos(a.record, b.record));
  for (const node of cut) {
    if (!visited.has(node.record.id)) {
      visit(node, { parent: null, depth: 0, index: 0, siblingCount: 1 });
    }
  }
  return oneStart(views);
}

/**
 * 스토리보드 카드가 되는 프레임(SB-1 · 디자인 캔버스 "레이어와 스토리보드"): 최상위 프레임만, 레이어 순서대로.
 * 프레임 밖 최상위 요소와 프레임 안 프레임은 카드가 아니다
 */
export function selectStoryboardFrames(
  nodes: readonly ScreenNodeView[],
): ScreenNodeView[] {
  return nodes.filter(
    (node) => node.parent === null && node.type === ScreenNodeType.enum.frame,
  );
}

/** 그 노드의 모든 하위(자기 자신 제외) */
export function screenDescendants(
  nodes: readonly ScreenNodeView[],
  id: string,
): Set<string> {
  const found = new Set<string>();
  const queue = [id];
  for (let current = queue.shift(); current; current = queue.shift()) {
    for (const node of nodes) {
      if (node.parent === current && !found.has(node.id)) {
        found.add(node.id);
        queue.push(node.id);
      }
    }
  }
  return found;
}

/** 캔버스 기준 왼쪽 위(부모들의 위치를 더한다) */
export function screenAbsolutePosition(
  nodes: readonly ScreenNodeView[],
  id: string,
): ScreenPoint {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  let x = 0;
  let y = 0;
  for (
    let node = byId.get(id);
    node;
    node = node.parent === null ? undefined : byId.get(node.parent)
  ) {
    x += node.x;
    y += node.y;
  }
  return { x, y };
}

/** 고른 것 중 맨 위 노드만(조상이 함께 골라졌으면 뺀다), 레이어 순서로 */
export function topScreenNodes(
  nodes: readonly ScreenNodeView[],
  ids: Iterable<string>,
): ScreenNodeView[] {
  const picked = new Set(ids);
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const covered = (node: ScreenNodeView): boolean => {
    for (
      let parent = byId.get(node.parent ?? '');
      parent;
      parent = byId.get(parent.parent ?? '')
    ) {
      if (picked.has(parent.id)) {
        return true;
      }
    }
    return false;
  };
  return nodes.filter((node) => picked.has(node.id) && !covered(node));
}
