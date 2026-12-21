import * as Y from 'yjs';

function toBase64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes));
}

/** Yjs 상대 위치 → 블록 위치(base64) */
export function encodeBlockPosition(relative: Y.RelativePosition): string {
  return toBase64(Y.encodeRelativePosition(relative));
}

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

function elementOf(item: Y.Item): Y.XmlElement | null {
  const content: unknown = item.content;
  return content instanceof Y.ContentType &&
    content.type instanceof Y.XmlElement
    ? content.type
    : null;
}

function contains(item: Y.Item, id: Y.ID): boolean {
  return (
    item.id.client === id.client &&
    item.id.clock <= id.clock &&
    id.clock < item.id.clock + item.length
  );
}

interface Insertion {
  /** 지운 블록 자리에 새로 넣은 살아 있는 블록 */
  inserted: Y.Item;
  /** 그 블록이 오른쪽 기준(rightOrigin)으로 삼은, 바로 앞에 바뀐 블록 */
  replaced: Y.Item;
}

/**
 * 블록 종류 바꾸기(문단 → 제목 · 목록 · 다시 문단): y-prosemirror는 옛 블록을 지우고 같은 자리에 새 블록을 넣는다.
 * 지운 블록 왼쪽으로 지운 항목만 이어지다 처음 만난 살아 있는 블록이, 그 사이 지운 항목을 오른쪽 기준으로 넣은 것이고
 * 댓글 단 블록이나 바로 앞에 바뀐 블록(제목 → 문단으로 되돌림)과 종류가 다르면 그 새 블록을 따라간다.
 * 옛 블록이 GC로 비워져 종류를 모르면 따르지 않는다: 바꾼 세션이 새 위치를 서버에 저장해 두므로(movedBlockPosition)
 * 새로 읽은 문서는 이미 새 블록을 가리킨다
 */
function replacementOf(removed: Y.Item): Y.Item | null {
  const insertion = insertedBefore(removed);
  const next = insertion && elementOf(insertion.inserted);
  if (!insertion || !next) {
    return null;
  }
  const changed = [removed, insertion.replaced].some((item) => {
    const old = elementOf(item);
    return old !== null && old.nodeName !== next.nodeName;
  });
  return changed ? insertion.inserted : null;
}

/** 지운 항목 왼쪽으로 지운 항목만 이어지다 처음 만난 살아 있는 항목이, 그 사이 지운 항목 앞에 넣은 것이면 그 넣음 */
function insertedBefore(removed: Y.Item): Insertion | null {
  const between: Y.Item[] = [removed];
  let inserted = removed.left;
  while (inserted?.deleted) {
    between.push(inserted);
    inserted = inserted.left;
  }
  const origin = inserted?.rightOrigin;
  const replaced = origin && between.find((item) => contains(item, origin));
  return inserted && replaced ? { inserted, replaced } : null;
}

/**
 * ⌘Z로 종류 바꾸기를 되돌림: 지운 새 블록이 오른쪽 기준(rightOrigin)으로 삼은 자리부터 지운 항목을 따라가며,
 * 종류가 다르고 되살린(redone) 옛 블록을 찾는다. 그 옛 블록의 redone이 되살린 블록이다
 */
function restoredOriginOf(doc: Y.Doc, removed: Y.Item): Y.Item | null {
  const name = elementOf(removed)?.nodeName;
  const origin = removed.rightOrigin;
  let item =
    name && origin && received(doc, origin) ? itemAt(doc, origin) : null;
  while (item?.deleted) {
    const old = elementOf(item);
    if (item.redone && old && old.nodeName !== name) {
      return item;
    }
    item = item.right;
  }
  return null;
}

/** 지운 블록 다음에 따라갈 항목: 제자리 교체로 넣은 새 블록, 아니면 되돌려 되살린 옛 블록 */
function stepFrom(doc: Y.Doc, removed: Y.Item): Y.ID | null {
  return (replacementOf(removed) ?? restoredOriginOf(doc, removed))?.id ?? null;
}

function received(doc: Y.Doc, id: Y.ID): boolean {
  return Y.getState(doc.store, id.client) > id.clock;
}

/** 저장소의 항목. 지워 비운 GC 구조면 null */
function itemAt(doc: Y.Doc, id: Y.ID): Y.Item | null {
  const found = Y.getItem(doc.store, id);
  return found instanceof Y.Item ? found : null;
}

const idKey = ({ client, clock }: Y.ID) => `${client}:${clock}`;

/**
 * 블록 항목을 지금 그 블록까지 따라간다: ⌘Z로 되살린 항목(redone) · 종류를 바꾼 새 블록.
 * 아직 받지 않았으면 undefined, 지워 비웠으면(GC 구조) null
 */
function liveItemOf(doc: Y.Doc, id: Y.ID): Y.Item | null | undefined {
  const seen = new Set<string>();
  let next: Y.ID | null = id;
  let item: Y.Item | null = null;
  while (next && !seen.has(idKey(next))) {
    seen.add(idKey(next));
    if (!received(doc, next)) {
      return undefined;
    }
    const found = itemAt(doc, next);
    if (!found) {
      return null;
    }
    item = found;
    next = found.redone ?? (found.deleted ? stepFrom(doc, found) : null);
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
 * 블록 위치를 지금 그 블록으로 옮긴다(⌘Z로 되살림 · 종류 바꾸기). 블록이 지워졌으면 null(CM-7, W10 결정 3).
 * 블록을 가리키지 않거나 아직 모르면 받은 그대로
 */
export function followBlockPosition(
  doc: Y.Doc,
  relative: Y.RelativePosition,
): Y.RelativePosition | null {
  if (!relative.item) {
    return relative;
  }
  const item = liveItemOf(doc, relative.item);
  if (item === undefined) {
    return relative;
  }
  if (item === null || isDeleted(item)) {
    return null;
  }
  return Y.compareIDs(item.id, relative.item)
    ? relative
    : new Y.RelativePosition(null, null, item.id, relative.assoc);
}

/**
 * 댓글을 단 블록이 지워졌는지(CM-7, W10 결정 3). 블록 위치는 그 블록 항목을 가리키므로,
 * 그 항목(또는 감싼 목록 · 표)이 지워졌으면 true. ⌘Z로 되살리거나 종류만 바꿨으면 false. 아직 모르면 false
 */
export function isBlockRemoved(doc: Y.Doc, position: string): boolean {
  const relative = decodeBlockPosition(position);
  return relative !== null && followBlockPosition(doc, relative) === null;
}

/**
 * 블록 항목이 바뀌어(종류 바꾸기 · ⌘Z로 되살림) 그 블록을 따라간 새 위치. 그대로거나 지웠거나 모르면 null.
 * 웹이 서버에 한 번 다시 저장해, 새로 읽은 문서(GC로 옛 블록을 따라갈 수 없음)에서도 그 블록에 붙게 한다
 */
export function movedBlockPosition(
  doc: Y.Doc,
  position: string,
): string | null {
  const relative = decodeBlockPosition(position);
  const followed = relative && followBlockPosition(doc, relative);
  return followed && followed !== relative
    ? encodeBlockPosition(followed)
    : null;
}
