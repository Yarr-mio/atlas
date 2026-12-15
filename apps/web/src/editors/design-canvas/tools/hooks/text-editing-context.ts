import { createContext, useContext } from 'react';

/** 텍스트 노드가 읽는 고치기 문맥(CV-5) */
export interface TextEditingValue {
  /** 지금 고치는 텍스트 노드. 그 노드는 글을 숨기고 입력칸이 대신 보인다 */
  readonly editingId: string | null;
  /** 더블클릭 · Enter로 고치기 시작 */
  readonly edit: (id: string) => void;
}

export const TextEditingContext = createContext<TextEditingValue>({
  editingId: null,
  edit: () => undefined,
});

export function useTextEditing(): TextEditingValue {
  return useContext(TextEditingContext);
}
