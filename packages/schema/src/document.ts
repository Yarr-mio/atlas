import { z } from 'zod';
import { LinkKind } from './link.ts';
import { PrdContent } from './prd.ts';

const MEBIBYTE = 1_048_576;
const MAX_MESSAGE_MEBIBYTES = 16;
const AGENT_DOCUMENT_MEBIBYTES = 2;

/** 문서 Y.Doc 구조 버전. 서버가 불러올 때 이 버전으로 맞춘다(저장 S-5) */
export const DOC_SCHEMA_VERSION = 1;

/** API 안 Hocuspocus 웹소켓 경로(ADR-007). 웹은 API_BASE 아래로 연결한다 */
export const COLLAB_PATH = '/collab';

/** 웹소켓 메시지 최대 크기: 문서 10MB + 첫 동기화 여유(저장 노트 "남은 질문") */
export const COLLAB_MAX_MESSAGE_BYTES = MAX_MESSAGE_MEBIBYTES * MEBIBYTE;

/**
 * 에이전트가 쓸 수 있는 Markdown 문서 크기(Y.Doc 바이트, 설계서 5-3). 사람의 편집은 막지 않는다.
 * 협업 편집은 저장이 거절돼도 화면에 남아 있어, 막으면 쓴 내용을 잃은 줄 모르게 된다
 */
export const AGENT_DOCUMENT_MAX_BYTES = AGENT_DOCUMENT_MEBIBYTES * MEBIBYTE;

/** 항목 공통 속성: 순서는 분수 인덱스 `pos`, 삭제는 소프트 삭제 `deleted`(S-5) */
export const DocItem = z.looseObject({
  pos: z.string().min(1),
  deleted: z.boolean().optional(),
});
export type DocItem = z.infer<typeof DocItem>;

/**
 * 문서에서 출발하는 링크(ADR-003). 출발 문서 Y.Doc이 원본이고 RDB link로 투영한다.
 * 대상은 (문서 ID, 항목 ID)로 가리키고 투영할 때 anchor로 바꾼다(ERD E-8)
 */
export const DocLink = z.object({
  /** 이 문서 안 출발 항목 ID */
  source: z.uuid(),
  targetDocument: z.uuid(),
  targetItem: z.uuid(),
  kind: LinkKind,
  /** 재검토 확인값: 확인한 때의 대상 content_hash(S-3) */
  acknowledgedHash: z.string().min(1).optional(),
});
export type DocLink = z.infer<typeof DocLink>;

/** Y.Doc을 JSON으로 바꾼 모양. 저장 때 이것으로 검증한다(S-6). 문서 타입별 항목 모양은 편집기 웨이브에서 넓힌다 */
export const DocumentContent = z.object({
  meta: z.looseObject({ schemaVersion: z.literal(DOC_SCHEMA_VERSION) }),
  items: z.record(z.uuid(), DocItem),
  links: z.record(z.uuid(), DocLink),
  /** PRD 문서만(W04-03): 문서 정보 · 14개 절 본문 */
  prd: PrdContent.optional(),
  /** Markdown 개발 문서 본문만(W11-02, D-1): 원문 그대로. 저장 때 document_content.markdown 사본이 된다 */
  markdown: z.string().optional(),
});
export type DocumentContent = z.infer<typeof DocumentContent>;

/** 연결 거절 이유(I05). 볼 수 없는 문서는 없는 문서와 같은 이유로 거절한다 */
export const CollabDenyReason = z.enum(['unauthenticated', 'not_found']);
export type CollabDenyReason = z.infer<typeof CollabDenyReason>;

/** 접속자 이름표 색 키(C-13). Atlas 파랑(내 선택)과 겹치지 않는 색만 둔다. 웹이 테마 토큰으로 바꾼다 */
export const PresenceColor = z.enum(['green', 'violet', 'amber']);
export type PresenceColor = z.infer<typeof PresenceColor>;

/** awareness `user` 필드. 서버가 연결 인증으로 정해 presence_self로 알려 준다 */
export const PresenceUser = z.object({
  id: z.uuid(),
  name: z.string(),
  color: PresenceColor,
});
export type PresenceUser = z.infer<typeof PresenceUser>;

/** awareness 칸: 캔버스 위 내 마우스 포인터(CM-9). 캔버스를 벗어나면 null */
export const CANVAS_POINTER_FIELD = 'canvasPointer';
export const CanvasPointer = z.object({
  /** 같은 문서 안에서 보고 있는 페이지(사용자 흐름은 흐름 ID). 같은 페이지끼리만 보인다 */
  page: z.string().min(1),
  /** 캔버스 좌표. 보는 사람마다 배율 · 화면 위치가 달라도 같은 자리다 */
  x: z.number(),
  y: z.number(),
});
export type CanvasPointer = z.infer<typeof CanvasPointer>;

/** awareness 칸: 포인터 옆 커서챗(CM-10). 문서 · DB에 저장하지 않는다. 말이 없으면 null */
export const CURSOR_CHAT_FIELD = 'cursorChat';
/** 커서챗 한마디 길이 상한(글자) */
export const CURSOR_CHAT_MAX_LENGTH = 100;
export const CursorChat = z.object({
  /** 말마다 새 값. 같은 글을 다시 보내도 새 말로 센다 */
  id: z.uuid(),
  text: z.string().trim().min(1).max(CURSOR_CHAT_MAX_LENGTH),
});
export type CursorChat = z.infer<typeof CursorChat>;

/** 서버 → 웹 stateless 메시지 종류. store_rejected는 저장 검증 실패(D07), presence_self는 내 접속자 정보(C-13) */
export const CollabSignalType = z.enum([
  'store_rejected',
  'presence_self',
  'content_replaced',
]);
export type CollabSignalType = z.infer<typeof CollabSignalType>;

export const CollabSignal = z.discriminatedUnion('type', [
  z.object({
    type: z.literal(CollabSignalType.enum.store_rejected),
    paths: z.array(z.string()),
  }),
  z.object({
    type: z.literal(CollabSignalType.enum.presence_self),
    user: PresenceUser,
  }),
  /** 서버가 문서 내용을 갈아 끼움(버전 복원). 받은 편집 세션은 실행 취소(L1) 스택을 비운다 */
  z.object({ type: z.literal(CollabSignalType.enum.content_replaced) }),
]);
export type CollabSignal = z.infer<typeof CollabSignal>;
