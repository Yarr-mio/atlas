import { z } from 'zod';
import { QaTcActorKind, QaTcHistoryItem, QaTcPerson } from './qa-tc.ts';

/** 저장 거절로 정상 문서에서 빠진 변경의 보관 항목 */
export const QaTcRejectedChangeItem = QaTcHistoryItem.extend({
  sheetId: z.string().nullable(),
  rowId: z.string().nullable(),
  columnId: z.string().nullable(),
  beforeValue: z.unknown(),
  afterValue: z.unknown(),
});

export const QaTcRejectedChange = z.object({
  id: z.uuid(),
  qaCaseId: z.uuid(),
  actor: QaTcPerson.nullable(),
  actorKind: z.enum([QaTcActorKind.user, QaTcActorKind.agent]),
  viaGrantId: z.uuid().nullable(),
  requestId: z.uuid().nullable(),
  reason: z.string(),
  rejectedAt: z.iso.datetime(),
  /** 거절 직전 Y.Doc 상태의 base64 */
  state: z.string(),
  items: z.array(QaTcRejectedChangeItem),
});

export const QaTcRejectedChangeList = z.object({
  items: z.array(QaTcRejectedChange),
});
export type QaTcRejectedChangeList = z.infer<typeof QaTcRejectedChangeList>;

/** 클라이언트가 복구 적용 전에 보관한 로컬 Y.Doc 상태 업로드 */
const REJECTED_STATE_MAX_CHARS = 8_000_000;

export const UploadQaTcRejectedChangeInput = z.object({
  state: z.string().min(1).max(REJECTED_STATE_MAX_CHARS),
});
export type UploadQaTcRejectedChangeInput = z.infer<
  typeof UploadQaTcRejectedChangeInput
>;

export function qaTcRejectedUploadPath(qaCaseId: string): string {
  return `/qa-cases/${qaCaseId}/tc-rejected-changes`;
}
