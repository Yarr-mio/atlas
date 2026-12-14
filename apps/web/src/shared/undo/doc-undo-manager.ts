import * as Y from 'yjs';

/** 내 편집 트랜잭션 표시. doc-model 명령의 origin으로 넘기면 ⌘Z 대상이 된다(C-10) */
export type UndoOrigin = object;

/** 자식 공유 타입(Y.Map · Y.Text …)을 담은 Item */
type TypeItem = Y.Item & { content: Y.ContentType };

function isTypeContent(item: Y.Item): item is TypeItem {
  return item.content instanceof Y.ContentType;
}

/** 지금 살아 있는 값 가운데 다른 클라이언트가 쓴 것이 있는지(자식 타입까지) */
function touchedByOthers(type: Y.AbstractType<unknown>, me: number): boolean {
  const items: Y.Item[] = [...type._map.values()];
  for (let item = type._start; item !== null; item = item.right) {
    items.push(item);
  }
  return items.some(
    (item) =>
      !item.deleted &&
      (item.id.client !== me ||
        (isTypeContent(item) && touchedByOthers(item.content.type, me))),
  );
}

/** 최상위 공유 타입 바로 아래 항목(항목 · 링크 하나)의 Item. 그 밖이면 null */
function enclosingEntry(item: Y.Item): TypeItem | null {
  let current: Y.Item | null = item;
  while (current !== null) {
    const parent = current.parent as Y.AbstractType<unknown>;
    if (parent._item === null) {
      return isTypeContent(current) ? current : null;
    }
    current = parent._item;
  }
  return null;
}

/** 내가 만든 항목을 그 뒤 팀원이 고쳤으면, 내 추가를 되돌려도 항목째 지우지 않는다 */
function keepsTeammateEdits(item: Y.Item, me: number): boolean {
  const entry = enclosingEntry(item);
  return (
    entry !== null &&
    entry.id.client === me &&
    touchedByOthers(entry.content.type, me)
  );
}

/**
 * 이번 편집 세션의 내 변경만 되돌리는 UndoManager(C-10).
 * 팀원이 그 뒤 고친 칸은 Yjs가 건너뛰고, 내가 만든 항목을 팀원이 고쳤으면 지우지 않는다(W01-05 2-14)
 */
export function createDocUndoManager(
  doc: Y.Doc,
  origin: UndoOrigin,
): Y.UndoManager {
  return new Y.UndoManager(doc, {
    trackedOrigins: new Set([origin]),
    deleteFilter: (item) => !keepsTeammateEdits(item, doc.clientID),
  });
}
