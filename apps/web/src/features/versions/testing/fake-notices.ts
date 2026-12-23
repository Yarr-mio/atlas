import {
  ChangeNoticeEvent,
  type NoticeRecipients,
  type VersionNotice,
  type VersionNoticeSummary,
} from '@/features/versions/lib/change-notice-contract';
import {
  type FakeVersions,
  replyVersions,
} from '@/shared/testing/fake-versions';
import {
  type ApiCall,
  type ApiReply,
  HttpMethod,
} from '@/shared/testing/stub-api';

const SERVER_ERROR = 500;
const RECIPIENTS_PATH = /\/notice-recipients\?/;
const NOTICES_PATH = /\/versions\/([^/]+)\/notices$/;
const VERSIONS_SUFFIX = '/versions';

/** 기획 변경 알림을 메모리에서 흉내 내는 서버. notices는 버전 id마다 받은 사람과 응답 */
export interface FakeNotices {
  people: NoticeRecipients['people'];
  notices: Map<string, VersionNotice[]>;
  /** 받는 사람 미리 보기 · 응답 목록을 500으로 답한다 */
  failing: boolean;
}

export function fakeNotices(overrides: Partial<FakeNotices> = {}): FakeNotices {
  return { people: [], notices: new Map(), failing: false, ...overrides };
}

export function noticeOf(
  name: string,
  overrides: Partial<VersionNotice> = {},
): VersionNotice {
  return {
    person: { id: crypto.randomUUID(), name },
    event: ChangeNoticeEvent.enum.tag,
    acknowledgedAt: null,
    appliedAt: null,
    scheduleImpactNote: null,
    ...overrides,
  };
}

function summaries(notices: readonly VersionNotice[]): VersionNoticeSummary[] {
  return Object.values(ChangeNoticeEvent.enum)
    .map((event) => {
      const sent = notices.filter((notice) => notice.event === event);
      const acknowledged = sent.filter(
        ({ acknowledgedAt }) => acknowledgedAt !== null,
      );
      return { event, acknowledged: acknowledged.length, total: sent.length };
    })
    .filter(({ total }) => total > 0);
}

/** 버전 목록 응답에 확인 n/m을 붙인다 */
function withSummaries(reply: ApiReply | undefined, server: FakeNotices) {
  const list = reply?.body as { items: { id: string }[] };
  return {
    body: {
      ...list,
      items: list.items.map((item) => ({
        ...item,
        notices: summaries(server.notices.get(item.id) ?? []),
      })),
    },
  };
}

/** 받는 사람 미리 보기 · 응답 목록이면 답하고, 아니면 undefined */
function replyNotice(server: FakeNotices, path: string): ApiReply | undefined {
  const versionId = NOTICES_PATH.exec(path)?.[1];
  if (versionId === undefined && !RECIPIENTS_PATH.test(path)) {
    return undefined;
  }
  if (server.failing) {
    return { status: SERVER_ERROR, body: { detail: '알림 서버 오류' } };
  }
  return versionId === undefined
    ? { body: { people: server.people } }
    : { body: { items: server.notices.get(versionId) ?? [] } };
}

/** 버전 · 알림 호출이면 답하고, 아니면 undefined. 버전 목록에는 확인 n/m을 붙인다 */
export function replyNotices(
  versions: FakeVersions,
  server: FakeNotices,
  call: ApiCall,
): ApiReply | undefined {
  const notice = replyNotice(server, call.path);
  if (notice) {
    return notice;
  }
  const reply = replyVersions(versions, call);
  const listed =
    call.method === HttpMethod.Get && call.path.endsWith(VERSIONS_SUFFIX);
  return listed ? withSummaries(reply, server) : reply;
}
