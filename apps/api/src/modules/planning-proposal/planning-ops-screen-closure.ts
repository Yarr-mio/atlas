import { DocShare } from '@polaris/doc-model';
import { SCREEN_DESCRIPTION_TYPE, ScreenNodeType } from '@polaris/schema';
import type * as Y from 'yjs';
import {
  type PlanningOpApplyResult,
  recordItemRestore,
} from '@/modules/planning-proposal/planning-ops-common.ts';

const [DELETED_KEY, PARENT_KEY, START_KEY, TARGET_KEY, TYPE_KEY] = [
  'deleted',
  'parent',
  'start',
  'target',
  'type',
] as const;

const isLiveYItem = (item: Y.Map<unknown>) => item.get(DELETED_KEY) !== true;
const itemsMapOf = (doc: Y.Doc) => doc.getMap<Y.Map<unknown>>(DocShare.Items);

const isLiveFrame = (item: Y.Map<unknown>): boolean =>
  isLiveYItem(item) && item.get(TYPE_KEY) === ScreenNodeType.enum.frame;

const isTopLevelFrame = (item: Y.Map<unknown>): boolean =>
  isLiveFrame(item) && (item.get(PARENT_KEY) ?? null) === null;

/** 지금 문서에 살아 있는 최상위 프레임인지. 시작 화면이 될 수 있는 것은 이것뿐이다 */
export function isTopLevelFrameId(doc: Y.Doc, id: string): boolean {
  const item = itemsMapOf(doc).get(id);
  return item !== undefined && isTopLevelFrame(item);
}

/** 시작 표시가 있는 살아 있는 프레임. 다른 화면 안으로 옮겨도 표시는 남고, 새로 지정하면 함께 지워진다 */
const markedStartFrames = (doc: Y.Doc) =>
  [...itemsMapOf(doc).entries()].filter(
    ([, item]) => isLiveFrame(item) && item.get(START_KEY) === true,
  );

/** 지금 시작 화면으로 표시된 프레임 ID(없으면 null). 여럿이면 최상위 프레임을 먼저 본다 */
export function currentStartFrameId(doc: Y.Doc): string | null {
  const marked = markedStartFrames(doc);
  const [id] = marked.find(([, item]) => isTopLevelFrame(item)) ??
    marked[0] ?? [null];
  return id;
}

/** 지금 시작 표시가 있는 프레임을 모두 역연산에 기록한다 */
export function snapshotStartFrames(
  doc: Y.Doc,
  out: PlanningOpApplyResult,
): void {
  for (const [id] of markedStartFrames(doc)) {
    recordItemRestore(doc, id, out.inverseOps);
  }
}

/** 삭제 범위를 정하는 칸만 뽑은 노드 · 디스크립션 */
export interface ScreenTreeItem {
  readonly type: unknown;
  readonly parent: unknown;
  readonly target: unknown;
}
export type ScreenTree = ReadonlyMap<string, ScreenTreeItem>;

/** 살아 있는 항목의 부모 · 대상 관계 */
export function readScreenTree(doc: Y.Doc): ScreenTree {
  const tree = new Map<string, ScreenTreeItem>();
  for (const [id, item] of itemsMapOf(doc).entries()) {
    if (isLiveYItem(item)) {
      tree.set(id, {
        type: item.get(TYPE_KEY),
        parent: item.get(PARENT_KEY),
        target: item.get(TARGET_KEY),
      });
    }
  }
  return tree;
}

export function isLiveScreenItem(doc: Y.Doc, id: string): boolean {
  const item = itemsMapOf(doc).get(id);
  return item !== undefined && isLiveYItem(item);
}

function buildChildrenMap(tree: ScreenTree): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const [id, { parent }] of tree) {
    if (typeof parent !== 'string') {
      continue;
    }
    const list = map.get(parent) ?? [];
    list.push(id);
    map.set(parent, list);
  }
  return map;
}

function addDescendants(
  childrenByParent: Map<string, string[]>,
  targets: Set<string>,
): void {
  const stack = [...targets];
  while (stack.length > 0) {
    for (const childId of childrenByParent.get(stack.pop()!) ?? []) {
      if (!targets.has(childId)) {
        targets.add(childId);
        stack.push(childId);
      }
    }
  }
}

function addTargetDescriptions(tree: ScreenTree, targets: Set<string>): void {
  for (const [id, { type, target }] of tree) {
    if (
      type === SCREEN_DESCRIPTION_TYPE &&
      typeof target === 'string' &&
      targets.has(target)
    ) {
      targets.add(id);
    }
  }
}

/** 삭제 대상 노드 + 모든 하위 노드 + 대상 디스크립션 ID */
export function deleteClosureOf(
  tree: ScreenTree,
  seedIds: readonly string[],
): Set<string> {
  const targets = new Set(seedIds.filter((id) => tree.has(id)));
  if (targets.size > 0) {
    addDescendants(buildChildrenMap(tree), targets);
    addTargetDescriptions(tree, targets);
  }
  return targets;
}

/** 지금 문서에서 함께 지워질 ID를 수집한다 */
export function collectDeleteClosure(
  doc: Y.Doc,
  seedIds: readonly string[],
): Set<string> {
  return deleteClosureOf(readScreenTree(doc), seedIds);
}
