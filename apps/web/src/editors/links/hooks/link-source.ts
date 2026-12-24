import { createContext, useContext } from 'react';

/** 연결을 보고 있는 항목(열린 패널의 항목). 연결을 따라가면 뒤로 왔을 때 이 항목을 다시 연다 */
export const LinkSourceContext = createContext<string | null>(null);

/** 패널 밖(스토리보드 카드 등)이면 null */
export function useLinkSource(): string | null {
  return useContext(LinkSourceContext);
}
