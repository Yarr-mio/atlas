import * as Y from 'yjs';

type Step = Y.UndoManager['undoStack'][number];

/** 내 단계가 덮은 것으로 적을 팀원의 변경 */
interface LateEdits {
  readonly transaction: Y.Transaction;
  readonly steps: readonly Step[];
  readonly me: number;
}

const enclosingItem = (item: Y.Item): Y.Item | null =>
  (item.parent as Y.AbstractType<unknown>)._item;

/** 자기와 그것을 담은 것 가운데 가장 바깥의 지워진 Item. 여기를 되살려야 안쪽도 보인다 */
function outermostDeleted(item: Y.Item): Y.Item {
  let outermost = item;
  for (
    let current: Y.Item | null = item;
    current !== null;
    current = enclosingItem(current)
  ) {
    if (current.deleted) {
      outermost = current;
    }
  }
  return outermost;
}

/** 같은 칸에 함께 쓴 값 가운데 이 값을 밀어낸 내 값 */
function winnerOf(item: Y.Item, me: number): Y.Item | null {
  let right = item.parentSub === null ? null : item.right;
  while (right !== null && right.id.client !== me) {
    right = right.right;
  }
  return right;
}

/** 되살릴 수 있게 Yjs가 내용을 비우지 못하게 한다. 담은 것까지 남아야 한다 */
function keep(item: Y.Item): void {
  let current: Y.Item | null = item;
  while (current !== null && !current.keep) {
    current.keep = true;
    current = enclosingItem(current);
  }
}

const isEmptied = (item: Y.Item): boolean =>
  item.content instanceof Y.ContentDeleted;

function withItem(set: Step['deletions'], { id, length }: Y.Item) {
  const added = Y.createDeleteSet();
  added.clients.set(id.client, [{ clock: id.clock, len: length }]);
  return Y.mergeDeleteSets([set, added]);
}

/**
 * 내 단계가 덮은 것으로 적는다. 서버에 늦게 닿은 값은 내용이 비워진 채 와서 되살릴 수 없으니,
 * 단계가 만든 것으로 적어 Yjs가 그 앞의 값으로 채우게 한다
 */
function recordLost(step: Step, item: Y.Item): void {
  if (isEmptied(item)) {
    step.insertions = withItem(step.insertions, item);
    return;
  }
  step.deletions = withItem(step.deletions, item);
  keep(item);
}

/** 이 변경에서 새로 왔지만 오자마자 지워진 팀원의 내용 */
function lostOnArrival({ transaction, me }: LateEdits): Y.Item[] {
  const lost: Y.Item[] = [];
  Y.iterateDeletedStructs(transaction, transaction.deleteSet, (struct) => {
    const { client, clock } = struct.id;
    if (
      struct instanceof Y.Item &&
      client !== me &&
      clock >= (transaction.beforeState.get(client) ?? 0)
    ) {
      lost.push(struct);
    }
  });
  return lost;
}

/**
 * 팀원이 내 변경을 받기 전에 쓴 내용은 도착하자마자 내 변경에 밀려 지워질 수 있다(같은 칸을 함께 고침,
 * 내가 지운 본문에 씀). Yjs는 이것을 내 단계에 적지 않아, 되돌리면 칸이 비거나 팀원 글이 빠진다.
 * 내 단계가 지운 것으로 적어 ⌘Z가 되살리게 한다
 */
export function recordLateEdits(late: LateEdits): void {
  const { steps, me } = late;
  if (steps.length === 0) {
    return;
  }
  const inside: { item: Y.Item; root: Y.Item }[] = [];
  for (const item of lostOnArrival(late)) {
    const root = outermostDeleted(item);
    if (root !== item) {
      inside.push({ item, root });
      continue;
    }
    const winner = winnerOf(item, me);
    const step =
      winner && steps.find((s) => Y.isDeleted(s.insertions, winner.id));
    if (step) {
      recordLost(step, item);
    }
  }
  for (const { item, root } of inside) {
    const step = steps.find((s) => Y.isDeleted(s.deletions, root.id));
    if (step && !isEmptied(item)) {
      recordLost(step, item);
    }
  }
}

/** 함께 쓴 팀원의 값을 이 값이 밀어냈고, 그 값이 비워진 채 와서 무엇이었는지 모르는지 */
export function hidesUnknownValue(item: Y.Item, step: Step): boolean {
  let left = item.parentSub === null ? null : item.left;
  while (left !== null) {
    if (
      left.id.client !== item.id.client &&
      isEmptied(left) &&
      Y.isDeleted(step.insertions, left.id)
    ) {
      return true;
    }
    left = left.left;
  }
  return false;
}
