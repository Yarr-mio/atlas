import { createContext, useContext } from 'react';
import type { Awareness } from 'y-protocols/awareness';

const CollabAwarenessContext = createContext<Awareness | null>(null);

/** 문서 연결의 awareness를 편집기(커서 · 이름표, C-13)에 건넨다. 연결 전 · 연결 없는 화면은 null */
export const CollabAwarenessProvider = CollabAwarenessContext.Provider;

export function useCollabAwareness(): Awareness | null {
  return useContext(CollabAwarenessContext);
}
