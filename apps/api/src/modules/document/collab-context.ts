import type { PlanningKind } from '@polaris/schema';

/** 저장 대상 문서. 연결 인증에서 정하고 불러오기 · 저장이 쓴다 */
export interface StoreTarget {
  workspaceId: string;
  projectId: string;
  documentId: string;
  documentType: PlanningKind;
}

/** Hocuspocus 연결 context(onAuthenticate가 정함) */
export interface CollabContext extends StoreTarget {
  userId: string;
  readOnly: boolean;
}
