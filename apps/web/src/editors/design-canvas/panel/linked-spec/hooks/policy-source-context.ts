import { createContext, useContext } from 'react';
import type * as Y from 'yjs';

/** 같은 프로젝트의 정책 정의표(공통 정책 원본, SP-6). 문서 화면(features)이 연결해 내려 준다 */
export interface PolicySource {
  readonly documentId: string;
  readonly doc: Y.Doc;
  /** 서버 내용을 받았는지. 받기 전 doc은 비어 있다 */
  readonly synced: boolean;
}

export const PolicySourceContext = createContext<PolicySource | null>(null);

/** 문서 화면 밖(단독 편집기 테스트 등)이면 null. 그때 `정책 추가`는 꺼진다 */
export function usePolicySource(): PolicySource | null {
  return useContext(PolicySourceContext);
}
