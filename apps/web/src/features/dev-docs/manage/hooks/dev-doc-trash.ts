import { createContext, useContext } from 'react';

/** 개발 문서를 휴지통으로 옮긴다. 실패하면 던진다 */
export interface DevDocTrash {
  move: (devDocId: string) => Promise<void>;
}

const DevDocTrashContext = createContext<DevDocTrash | null>(null);

/** 개발 문서 영역(DevDocsLayout)이 준다: 문서 화면을 떠나도 되돌리기 토스트가 남는다 */
export const DevDocTrashProvider = DevDocTrashContext.Provider;

/** 개발 문서 영역 밖(문서 화면 단독 테스트 등)이면 null: 휴지통 메뉴를 두지 않는다 */
export function useDevDocTrash(): DevDocTrash | null {
  return useContext(DevDocTrashContext);
}
