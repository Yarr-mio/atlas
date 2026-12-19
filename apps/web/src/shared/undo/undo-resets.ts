import type * as Y from 'yjs';

type ResetListener = () => void;

const listeners = new WeakMap<Y.Doc, Set<ResetListener>>();

/** 서버가 문서 내용을 갈아 끼웠다(버전 복원). 그 문서의 ⌘Z 스택을 비우게 한다 */
export function resetUndo(doc: Y.Doc): void {
  listeners.get(doc)?.forEach((listener) => listener());
}

/** 돌려준 함수를 부르면 구독을 끊는다 */
export function onUndoReset(doc: Y.Doc, listener: ResetListener): () => void {
  const subscribed = listeners.get(doc) ?? new Set<ResetListener>();
  listeners.set(doc, subscribed);
  subscribed.add(listener);
  return () => {
    subscribed.delete(listener);
  };
}
