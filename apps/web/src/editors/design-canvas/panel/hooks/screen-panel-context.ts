import type { ScreenNodeView } from '@polaris/doc-model';
import { createContext, useContext } from 'react';
import type * as Y from 'yjs';
import type { UndoOrigin } from '@/shared/undo';

/** 오른쪽 패널이 읽고 쓰는 문서 · ⌘Z 출처 · 레이어 노드(레이어 순서) */
export interface ScreenPanelValue {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  nodes: readonly ScreenNodeView[];
}

export const ScreenPanelContext = createContext<ScreenPanelValue | null>(null);

export function useScreenPanel(): ScreenPanelValue {
  const value = useContext(ScreenPanelContext);
  if (!value) {
    throw new Error('ScreenPanelContext 안에서만 쓴다');
  }
  return value;
}
