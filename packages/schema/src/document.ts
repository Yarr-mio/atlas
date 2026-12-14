import { z } from 'zod';

const MEBIBYTE = 1_048_576;
const MAX_MESSAGE_MEBIBYTES = 16;

/** 문서 Y.Doc 구조 버전. 서버가 불러올 때 이 버전으로 맞춘다(저장 S-5) */
export const DOC_SCHEMA_VERSION = 1;

/** API 안 Hocuspocus 웹소켓 경로(ADR-007). 웹은 API_BASE 아래로 연결한다 */
export const COLLAB_PATH = '/collab';

/** 웹소켓 메시지 최대 크기: 문서 10MB + 첫 동기화 여유(저장 노트 "남은 질문") */
export const COLLAB_MAX_MESSAGE_BYTES = MAX_MESSAGE_MEBIBYTES * MEBIBYTE;

/** 항목 공통 속성: 순서는 분수 인덱스 `pos`, 삭제는 소프트 삭제 `deleted`(S-5) */
export const DocItem = z.looseObject({
  pos: z.string().min(1),
  deleted: z.boolean().optional(),
});
export type DocItem = z.infer<typeof DocItem>;

/** Y.Doc을 JSON으로 바꾼 모양. 저장 때 이것으로 검증한다(S-6). 문서 타입별 항목 모양은 편집기 웨이브에서 넓힌다 */
export const DocumentContent = z.object({
  meta: z.looseObject({ schemaVersion: z.literal(DOC_SCHEMA_VERSION) }),
  items: z.record(z.uuid(), DocItem),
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

/** 서버 → 웹 stateless 메시지 종류. store_rejected는 저장 검증 실패(D07), presence_self는 내 접속자 정보(C-13) */
export const CollabSignalType = z.enum(['store_rejected', 'presence_self']);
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
]);
export type CollabSignal = z.infer<typeof CollabSignal>;
