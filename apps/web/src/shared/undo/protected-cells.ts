import * as Y from 'yjs';

type Step = Y.UndoManager['undoStack'][number];

/** 되살리면 안 되는 칸인지 가리는 데 쓰는 것 */
interface CellGuard {
  readonly step: Step;
  /** 팀원이 쓴 값이거나 팀원의 글이 든 값인지 */
  readonly holdsTeammateValue: (item: Y.Item) => boolean;
  /** 되돌린 뒤 팀원이 고쳐서 그대로 둘 칸인지(다시 실행만) */
  readonly keepsTouched?: ((item: Y.Item) => boolean) | undefined;
}

/** 이 칸의 지금 값에 팀원의 글이 있거나, 이 단계가 지운 더 나중 값이 있어서 옛 값을 되살리면 안 되는지 */
function isProtected(
  item: Y.Item,
  { step, holdsTeammateValue, keepsTouched }: CellGuard,
): boolean {
  const cell = item.parentSub;
  if (cell === null) {
    return false;
  }
  if (keepsTouched?.(item)) {
    return true;
  }
  const current = (item.parent as Y.AbstractType<unknown>)._map.get(cell);
  if (current && !current.deleted && holdsTeammateValue(current)) {
    return true;
  }
  for (let later = item.right; later !== null; later = later.right) {
    if (
      Y.isDeleted(step.deletions, later.id) &&
      !Y.isDeleted(step.insertions, later.id)
    ) {
      return true;
    }
  }
  return false;
}

/**
 * 이 단계가 지운 것 가운데 되살릴 것. Yjs의 deleteFilter는 지우기만 막고 옛 값이 지금 값을 덮는 것은
 * 막지 못해, 팀원의 글이 든 칸의 옛 값(안쪽 내용까지)을 미리 뺀다
 */
export function restorableDeletions(
  transaction: Y.Transaction,
  guard: CellGuard,
): Step['deletions'] {
  const { deletions } = guard.step;
  const verdicts = new Map<Y.Item, boolean>();
  const isProtectedCell = (item: Y.Item): boolean => {
    const verdict = verdicts.get(item) ?? isProtected(item, guard);
    verdicts.set(item, verdict);
    return verdict;
  };
  const isInProtectedCell = (item: Y.Item): boolean => {
    let current: Y.Item | null = item;
    while (current !== null && Y.isDeleted(deletions, current.id)) {
      if (isProtectedCell(current)) {
        return true;
      }
      current = (current.parent as Y.AbstractType<unknown>)._item;
    }
    return false;
  };
  const restorable = Y.createDeleteSet();
  Y.iterateDeletedStructs(transaction, deletions, (struct) => {
    if (struct instanceof Y.Item && !isInProtectedCell(struct)) {
      const { client, clock } = struct.id;
      const ranges = restorable.clients.get(client) ?? [];
      ranges.push({ clock, len: struct.length });
      restorable.clients.set(client, ranges);
    }
  });
  return Y.mergeDeleteSets([restorable]);
}
