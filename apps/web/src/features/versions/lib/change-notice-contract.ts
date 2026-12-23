/**
 * 임시 계약: W12-01(#348)의 `packages/schema/src/change-notice.ts`와 `VersionItem.notices`를 같은 모양으로 옮긴 것.
 * #348이 머지되면 이 파일을 지우고 `@polaris/schema`에서 가져온다. 그때까지 응답 검증은 하지 않는다
 */
import type {
  VersionItem as SchemaVersionItem,
  VersionList as SchemaVersionList,
} from '@polaris/schema';

const unchecked = <T>() => ({ parse: (value: unknown) => value as T });

export type ChangeNoticeEvent = 'tag' | 'restore';
export const ChangeNoticeEvent = {
  enum: { tag: 'tag', restore: 'restore' },
} as const;

interface NoticePerson {
  id: string;
  name: string;
}

export type NoticeRecipientsQuery =
  { event: 'tag' } | { event: 'restore'; versionId: string };

export interface NoticeRecipients {
  people: NoticePerson[];
}
export const NoticeRecipients = unchecked<NoticeRecipients>();

export interface VersionNoticeSummary {
  event: ChangeNoticeEvent;
  acknowledged: number;
  total: number;
}

export interface ChangeNoticeResponse {
  acknowledgedAt: string | null;
  appliedAt: string | null;
  scheduleImpactNote: string | null;
}

export interface VersionNotice extends ChangeNoticeResponse {
  person: NoticePerson;
  event: ChangeNoticeEvent;
}

export interface VersionNoticeList {
  items: VersionNotice[];
}
export const VersionNoticeList = unchecked<VersionNoticeList>();

export type VersionItem = SchemaVersionItem & {
  notices: VersionNoticeSummary[];
};

export type VersionList = Omit<SchemaVersionList, 'items'> & {
  items: VersionItem[];
};

/** 지금 서버 · 가짜 서버에는 notices가 없어 빈 배열로 채운다 */
export const VersionList = {
  parse: (value: unknown): VersionList => {
    const list = value as VersionList;
    return {
      ...list,
      items: list.items.map((item) => ({
        ...item,
        notices: (item as Partial<VersionItem>).notices ?? [],
      })),
    };
  },
};
