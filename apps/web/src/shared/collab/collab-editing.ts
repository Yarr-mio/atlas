import type { Awareness } from 'y-protocols/awareness';
import type * as Y from 'yjs';

const EDITING_FIELD = 'editing';

/** 마지막 내 편집 뒤 이 시간 동안 "편집 중"으로 알린다 */
export const EDITING_IDLE_MS = 30_000;

/** awareness 상태 하나가 "편집 중"인지(I04) */
export function isEditing(state: Record<string, unknown>): boolean {
  return state[EDITING_FIELD] === true;
}

/**
 * 내 편집(로컬 트랜잭션)이 생기면 awareness에 편집 중을 싣고, idleMs 동안 편집이 없으면 내린다(I04).
 * 서버에서 온 변경은 로컬 트랜잭션이 아니라 세지 않는다. 해제 함수를 돌려준다
 */
export function trackEditing(
  awareness: Awareness,
  idleMs: number = EDITING_IDLE_MS,
): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const announce = (editing: boolean) => {
    const local = awareness.getLocalState();
    if (local && isEditing(local) !== editing) {
      awareness.setLocalStateField(EDITING_FIELD, editing);
    }
  };

  const onUpdate = (
    _update: Uint8Array,
    _origin: unknown,
    _doc: Y.Doc,
    transaction: Y.Transaction,
  ) => {
    if (!transaction.local) {
      return;
    }
    announce(true);
    clearTimeout(timer);
    timer = setTimeout(() => announce(false), idleMs);
  };

  awareness.doc.on('update', onUpdate);
  return () => {
    clearTimeout(timer);
    awareness.doc.off('update', onUpdate);
  };
}
