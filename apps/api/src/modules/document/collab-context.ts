import type {
  FixedDevDocKind,
  PresenceColor,
  StoredDocumentType,
} from '@polaris/schema';

/** 저장 대상 문서. 연결 인증에서 정하고 불러오기 · 저장이 쓴다 */
export interface StoreTarget {
  workspaceId: string;
  projectId: string;
  documentId: string;
  documentType: StoredDocumentType;
  /** 공통 고정 문서의 구조화 본문이면 그 종류. 저장 검증 · 투영 · 이력이 종류별로 갈린다 */
  fixedKind?: FixedDevDocKind | null;
}

/** Hocuspocus 연결 context(onAuthenticate가 정함) */
export interface CollabContext extends StoreTarget {
  userId: string;
  /** 연결을 연 로그인 세션. 그 세션을 끊으면 연결도 닫는다 */
  sessionId: string;
  /** 접속자 표시 이름(C-13) */
  userName: string;
  readOnly: boolean;
  /** 접속자 이름표 색. 연결이 붙을 때 정한다(collab presence) */
  presenceColor?: PresenceColor;
}
