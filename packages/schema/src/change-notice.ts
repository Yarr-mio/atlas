import { z } from 'zod';
import { ContractTarget } from './contract-target.ts';
import { AnchorKind } from './link.ts';

/** 기획 변경 알림을 보내는 일(CD-20): 버전 태그 달기 · 다른 버전으로 복원 */
export const ChangeNoticeEvent = z.enum(['tag', 'restore']);
export type ChangeNoticeEvent = z.infer<typeof ChangeNoticeEvent>;

export const SCHEDULE_IMPACT_NOTE_MAX_LENGTH = 1000;

const NoticePerson = z.object({ id: z.uuid(), name: z.string() });

/** 보내기 전 받는 사람 미리 보기: 태그는 지금 내용, 복원은 고른 버전과 견준다 */
export const NoticeRecipientsQuery = z.discriminatedUnion('event', [
  z.object({ event: z.literal(ChangeNoticeEvent.enum.tag) }),
  z.object({
    event: z.literal(ChangeNoticeEvent.enum.restore),
    versionId: z.uuid(),
  }),
]);
export type NoticeRecipientsQuery = z.infer<typeof NoticeRecipientsQuery>;

export const NoticeRecipients = z.object({ people: z.array(NoticePerson) });
export type NoticeRecipients = z.infer<typeof NoticeRecipients>;

/** 버전 목록의 확인 n/m(CD-28). 알림을 보낸 적 있는 일마다 하나 */
export const VersionNoticeSummary = z.object({
  event: ChangeNoticeEvent,
  acknowledged: z.number().int().nonnegative(),
  total: z.number().int().positive(),
});
export type VersionNoticeSummary = z.infer<typeof VersionNoticeSummary>;

/** 받은 사람의 응답. 아직 답하지 않은 칸은 null */
export const ChangeNoticeResponse = z.object({
  acknowledgedAt: z.iso.datetime().nullable(),
  appliedAt: z.iso.datetime().nullable(),
  scheduleImpactNote: z.string().nullable(),
});
export type ChangeNoticeResponse = z.infer<typeof ChangeNoticeResponse>;

/** 알림에 담긴 바뀐 FR · 화면. 이름 · 코드는 지금 것이고, 지운 항목은 마지막 이름이 남는다 */
export const ChangeNoticeItem = z.object({
  itemKey: z.uuid(),
  code: z.string().nullable(),
  label: z.string(),
  kind: AnchorKind,
  /** 이 항목에 이은 엔드포인트 · 테이블(CD-21). 지운 것은 없다 */
  contracts: z.array(ContractTarget),
});
export type ChangeNoticeItem = z.infer<typeof ChangeNoticeItem>;

/** 버전 하나의 알림을 받은 사람과 그 응답 */
export const VersionNotice = ChangeNoticeResponse.extend({
  person: NoticePerson,
  event: ChangeNoticeEvent,
  /** 그 사람과 이어진 바뀐 FR · 화면 */
  items: z.array(ChangeNoticeItem),
});
export type VersionNotice = z.infer<typeof VersionNotice>;

export const VersionNoticeList = z.object({ items: z.array(VersionNotice) });
export type VersionNoticeList = z.infer<typeof VersionNoticeList>;

/** `확인함`(+ 반영함 · 일정 영향 메모). 확인 없이 다른 칸만 보낼 수 없다 */
export const RespondChangeNoticeInput = z.object({
  acknowledged: z.literal(true),
  applied: z.boolean().optional(),
  scheduleImpactNote: z
    .string()
    .trim()
    .min(1)
    .max(SCHEDULE_IMPACT_NOTE_MAX_LENGTH)
    .optional(),
});
export type RespondChangeNoticeInput = z.infer<typeof RespondChangeNoticeInput>;
