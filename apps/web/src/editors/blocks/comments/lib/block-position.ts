import * as Y from 'yjs';

function fromBase64(text: string): Uint8Array | null {
  try {
    return Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
  } catch {
    return null;
  }
}

/** 블록 위치(base64) → Yjs 상대 위치. 깨진 값이면 null */
export function decodeBlockPosition(
  position: string,
): Y.RelativePosition | null {
  const bytes = fromBase64(position);
  if (!bytes) {
    return null;
  }
  try {
    return Y.decodeRelativePosition(bytes);
  } catch {
    return null;
  }
}

/** ⌘Z로 되살린 항목은 새 항목이라(redone) 끝까지 따라간다. 아직 받지 않았으면 undefined, 지워 비웠으면(GC) null */
function liveItemOf(doc: Y.Doc, id: Y.ID): Y.Item | null | undefined {
  let next: Y.ID | null = id;
  let item: Y.Item | null = null;
  while (next) {
    if (Y.getState(doc.store, next.client) <= next.clock) {
      return undefined;
    }
    const found = Y.getItem(doc.store, next);
    if (!(found instanceof Y.Item)) {
      return null;
    }
    item = found;
    next = found.redone;
  }
  return item;
}

/** 그 항목이나 감싼 항목(목록 · 표) 중 하나라도 지워졌는지 */
function isDeleted(item: Y.Item): boolean {
  let current: Y.Item | null = item;
  while (current) {
    if (current.deleted) {
      return true;
    }
    const parent: unknown = current.parent;
    current = parent instanceof Y.AbstractType ? parent._item : null;
  }
  return false;
}

/**
 * 댓글을 단 블록이 지워졌는지(CM-7, W10 결정 3). 블록 위치는 그 블록 항목을 가리키므로,
 * 그 항목(또는 감싼 목록 · 표)이 지워졌으면 true. ⌘Z로 되살리면 false. 아직 모르면 false
 */
export function isBlockRemoved(doc: Y.Doc, position: string): boolean {
  const relative = decodeBlockPosition(position);
  if (!relative?.item) {
    return false;
  }
  const item = liveItemOf(doc, relative.item);
  return item === undefined ? false : item === null || isDeleted(item);
}
