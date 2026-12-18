import { createContext, useContext } from 'react';
import type * as Y from 'yjs';
import type { UndoOrigin } from '@/shared/undo';

export interface PolicyEditorContextValue {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  /** 문서 정책 행 한도(POL-6)에 닿았는지 */
  rowLimitReached: boolean;
  /** 연결 패널이 열린 정책 행(POL-12). 없으면 null */
  linkRowId: string | null;
  /** 연결 패널이 열린 행의 `#` 칸에 건다: 그 행이 보이게 화면을 맞출 때 잰다 */
  linkRowRef: (cell: HTMLElement | null) => void;
  /** 행의 `연결 편집`: 오른쪽 연결 패널을 그 행으로 연다 */
  editLinks: (rowId: string) => void;
  /** 행 삭제(POL-13): 끊길 연결이 있으면 확인 뒤, 없으면 바로 지우고 done을 부른다 */
  requestRowDelete: (rowIds: readonly string[], done: () => void) => void;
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
