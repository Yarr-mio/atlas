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

const isTopLevelFrame = (item: Y.Map<unknown>): boolean => {
  const parent = item.get(PARENT_KEY);
  return (
    isLiveYItem(item) &&
    item.get(TYPE_KEY) === ScreenNodeType.enum.frame &&
    (parent === null || parent === undefined)
  );
};

/** 현재 start=true인 최상위 프레임 ID를 돌려준다(없으면 null) */
export function currentStartFrameId(doc: Y.Doc): string | null {
  for (const [id, item] of itemsMapOf(doc).entries()) {
    if (isTopLevelFrame(item) && item.get(START_KEY) === true) {
      return id;
    }
  }
  return null;
}

/** 현재 start=true인 최상위 프레임을 역연산에 기록한다 */
export function snapshotStartFrames(
  doc: Y.Doc,
  out: PlanningOpApplyResult,
): void {
  for (const [id, item] of itemsMapOf(doc).entries()) {
    if (isTopLevelFrame(item) && item.get(START_KEY) === true) {
      recordItemRestore(doc, id, out.inverseOps);
    }
  }
}

function buildChildrenMap(items: Y.Map<Y.Map<unknown>>): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const [id, item] of items.entries()) {
    const parent = isLiveYItem(item) ? item.get(PARENT_KEY) : undefined;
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

function addTargetDescriptions(
  items: Y.Map<Y.Map<unknown>>,
  targets: Set<string>,
): void {
  for (const [id, item] of items.entries()) {
    const target = item.get(TARGET_KEY);
    if (
      isLiveYItem(item) &&
      item.get(TYPE_KEY) === SCREEN_DESCRIPTION_TYPE &&
      typeof target === 'string' &&
      targets.has(target)
    ) {
      targets.add(id);
    }
  }
}

/** 삭제 대상 노드 + 모든 하위 노드 + 대상 디스크립션 ID를 수집한다 */
export function collectDeleteClosure(
  doc: Y.Doc,
  seedIds: readonly string[],
): Set<string> {
  const items = itemsMapOf(doc);
  const targets = new Set(
    seedIds.filter((id) => {
      const item = items.get(id);
      return item !== undefined && isLiveYItem(item);
    }),
  );
  addDescendants(buildChildrenMap(items), targets);
  addTargetDescriptions(items, targets);
  return targets;
}
