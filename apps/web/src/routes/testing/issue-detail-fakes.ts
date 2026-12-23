import type { InboxItem } from '@polaris/schema';
import { HttpStatus } from '@/shared/api-client';
import { type FakeDevDocs, replyDevDocs } from '@/shared/testing/fake-dev-docs';
import {
  FAKE_ISSUE_ME,
  type FakeIssues,
  fakeIssues,
  replyIssues,
  seedIssue,
} from '@/shared/testing/fake-issues';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { stubShellApi } from '@/shared/testing/fake-shell';
import type { ApiCall } from '@/shared/testing/stub-api';
import { OWNER_SHELL } from '@/routes/testing/render-route';

export const ISSUE_PATH = '/w/polaris/p/ATLAS/issues/ATLAS-1';
const TEAM_PATH = '/workspaces/polaris';
const INBOX = '/workspaces/polaris/inbox';
const ISSUE_API = '/workspaces/polaris/projects/ATLAS/issues/1';
const SERVER_ERROR = 500;
export const JIEUN = {
  id: '0193a000-0000-7000-8000-0000000000e2',
  name: '지은',
  email: 'jieun@example.com',
};
export const HANEUL = {
  id: '0193a000-0000-7000-8000-0000000000e3',
  name: '하늘',
  email: 'haneul@example.com',
};
const TEAM = {
  id: '0193a000-0000-7000-8000-0000000000aa',
  slug: 'polaris',
  name: 'Polaris 팀',
  role: 'owner' as const,
};
/** /me가 FAKE_ISSUE_ME와 같은 id라 그가 쓴 댓글이 내 댓글이다 */
const SHELL = {
  ...OWNER_SHELL,
  me: { ...OWNER_SHELL.me, id: FAKE_ISSUE_ME.userId },
};

/** 이슈 상세 브라우저 테스트의 가짜 서버: 이슈 ATLAS-1 하나, 팀원 지은 · 하늘, 받은함 */
export interface IssueDetailServer {
  store: FakeIssues;
  inbox: InboxItem[];
  /** 개발 문서 트리(관련 문서 고르기 · 설명의 위키링크) */
  docs: FakeDevDocs;
  /** true면 이슈 상세 GET이 500 */
  failDetail: boolean;
}

function replyInbox(server: IssueDetailServer, call: ApiCall) {
  if (call.path === `${INBOX}/count`) {
    return { body: { open: server.inbox.length } };
  }
  if (call.path.startsWith(`${INBOX}?`)) {
    return { body: { items: server.inbox, nextCursor: null } };
  }
  if (call.path.startsWith(INBOX) && call.path.endsWith('/resolve')) {
    return { status: HttpStatus.NoContent };
  }
  return undefined;
}

export function stubIssueDetail(): IssueDetailServer {
  const store = fakeIssues();
  store.members = [JIEUN, HANEUL];
  store.detail.people.push(
    { userId: JIEUN.id, name: JIEUN.name },
    { userId: HANEUL.id, name: HANEUL.name },
  );
  seedIssue(store, 'ATLAS', { title: '채팅 API 재연결', bodyMd: '처음 설명' });
  const server: IssueDetailServer = {
    store,
    inbox: [],
    docs: { repositories: [], common: [], branches: [] },
    failDetail: false,
  };
  const projects = readProjects(fakeProjects());
  stubShellApi(SHELL, (call: ApiCall) => {
    if (call.path === TEAM_PATH) {
      return { body: TEAM };
    }
    if (server.failDetail && call.path === ISSUE_API) {
      return { status: SERVER_ERROR, body: { code: 'server.internal' } };
    }
    return (
      replyInbox(server, call) ??
      replyIssues(store, call) ??
      replyDevDocs(server.docs, call) ??
      projects(call)
    );
  });
  return server;
}
