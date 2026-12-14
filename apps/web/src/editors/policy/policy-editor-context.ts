import { createContext, useContext } from 'react';
import type * as Y from 'yjs';
import type { UndoOrigin } from '@/shared/undo';

export interface PolicyEditorContextValue {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  /** 문서 정책 행 한도(POL-6)에 닿았는지 */
  rowLimitReached: boolean;
}

/** 캔버스는 노드 id만 넘기므로 표 카드가 문서 · 실행 취소 origin을 여기서 읽는다 */
export const PolicyEditorContext =
  createContext<PolicyEditorContextValue | null>(null);

export function usePolicyEditor(): PolicyEditorContextValue {
  const value = useContext(PolicyEditorContext);
  if (!value) {
    throw new Error('PolicyEditorContext 밖에서 표 카드를 그렸다');
  }
  return value;
}
