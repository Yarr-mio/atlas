import type {
  LinkTarget,
  PlanningSuggestion,
  PlanningSuggestionReason,
} from '@polaris/schema';
import { OWNER_SHELL, renderAt } from '@/routes/testing/render-route';
import {
  fakeBranch,
  fakeCommonDocs,
  type FakeDevDocs,
  fakeDoc,
  replyDevDocs,
} from '@/shared/testing/fake-dev-docs';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { stubShellApi } from '@/shared/testing/fake-shell';
import {
  type ApiCall,
  type ApiReply,
  HttpMethod,
} from '@/shared/testing/stub-api';

export const NEW_DOC_PATH = '/w/polaris/p/ATLAS/docs/new';
const SUGGESTIONS = '/dev-links/suggestions?';
const DEV_DOCS = '/dev-docs';
const PLANNING_LINKS = '/planning-links';
const TEAM_PATH = '/workspaces/polaris';
const TEAM = {
  id: '0193a000-0000-7000-8000-0000000000aa',
  slug: 'polaris',
  name: 'Polaris 팀',
  role: 'owner' as const,
};
export const NO_CONTENT = 204;
export const CONFLICT = 409;
export const SERVER_ERROR = 500;
export const REJECTED = '기획 문서에 저장할 수 없는 내용이 있습니다.';
export const NEW_TITLE = '채팅 API 설계';
export const OTHER_DOC = '2026-12-01-다른-문서';
const PRD_ID = '0193a000-0000-7000-8000-0000000000d1';

function suggestion(
  name: string,
  reasons: PlanningSuggestionReason[],
  target: Partial<LinkTarget> = {},
): PlanningSuggestion {
  return {
    target: {
      documentId: PRD_ID,
      documentKind: 'prd',
      itemKey: crypto.randomUUID(),
      kind: 'requirement',
      code: null,
      label: name,
      deleted: false,
      ...target,
    },
    reasons,
  };
}

export const SEND = suggestion(
  '채팅 메시지 보내기',
  [
    { kind: 'branch_issue', issueKeys: ['ATLAS-21'] },
    { kind: 'folder_docs', count: 2 },
  ],
  { code: 'FR-04' },
);
export const LIST = suggestion(
  '채팅 목록',
  [{ kind: 'folder_docs', count: 1 }],
  {
    code: 'FR-05',
  },
);
export const ROOM = suggestion('채팅방', [{ kind: 'title' }], {
  kind: 'screen',
  documentKind: 'screens',
});

export const refOf = ({
  target: { documentId, itemKey },
}: PlanningSuggestion) => ({
  documentId,
  itemKey,
});

interface Replies {
  repositories?: FakeDevDocs['repositories'];
  createDoc?: () => ApiReply | undefined;
  suggest?: (call: ApiCall) => ApiReply | Promise<ApiReply>;
  link?: (call: ApiCall) => ApiReply | Promise<ApiReply>;
}

const isPost = (call: ApiCall, end: string) =>
  call.method === HttpMethod.Post && call.path.endsWith(end);

/** 잇는 요청 주소의 개발 문서 id */
const LINKED_DOC = /\/dev-docs\/([^/]+)\/planning-links$/;

/** 문서 만들기 · 잇기 요청이 무엇을 어디로 보냈는지 */
function requestLog(store: FakeDevDocs, calls: readonly ApiCall[]) {
  const links = () => calls.filter((call) => isPost(call, PLANNING_LINKS));
  return {
    linked: () => links().map(({ body }) => body),
    /** 잇는 요청이 간 문서 id(겹침 없이) */
    linkedDocs: () => [
      ...new Set(links().map(({ path }) => LINKED_DOC.exec(path)?.[1])),
    ],
    createdId: () =>
      store.branches[0]?.docs.find(({ title }) => title === NEW_TITLE)?.id,
    createdDocs: () => calls.filter((call) => isPost(call, DEV_DOCS)).length,
  };
}

function stubServer(
  store: FakeDevDocs,
  {
    createDoc = () => undefined,
    suggest = () => ({ body: { items: [SEND, LIST, ROOM] } }),
    link = () => ({ status: NO_CONTENT }),
  }: Replies,
): ApiCall[] {
  const projects = readProjects(fakeProjects());
  return stubShellApi(OWNER_SHELL, (call: ApiCall) => {
    if (call.path === TEAM_PATH) {
      return { body: TEAM };
    }
    if (call.path.includes(SUGGESTIONS)) {
      return suggest(call);
    }
    if (call.path.endsWith(PLANNING_LINKS)) {
      return isPost(call, PLANNING_LINKS)
        ? link(call)
        : { body: { items: [] } };
    }
    const refused = isPost(call, DEV_DOCS) ? createDoc() : undefined;
    return refused ?? replyDevDocs(store, call) ?? projects(call);
  });
}

/** 가짜 서버로 새 문서 창을 연다. 폴더는 feat/ATLAS-21-chat(문서 하나) · feat/other */
export async function openDialog(replies: Replies = {}) {
  const store: FakeDevDocs = {
    common: fakeCommonDocs(),
    repositories: replies.repositories ?? [],
    branches: [
      fakeBranch('feat/ATLAS-21-chat', { docs: [fakeDoc('plan', OTHER_DOC)] }),
      fakeBranch('feat/other'),
    ],
  };
  const calls = stubServer(store, replies);
  const { screen, router } = await renderAt(NEW_DOC_PATH);
  const dialog = screen.getByRole('dialog', { name: '새 문서' });
  return {
    screen,
    dialog,
    section: dialog.getByRole('region', { name: '기획 연결 제안' }),
    create: dialog.getByRole('button', { name: '만들기' }),
    title: dialog.getByRole('textbox', { name: '제목' }),
    location: () => router.state.location.pathname,
    ...requestLog(store, calls),
  };
}

export const DOC_PAGE = /\/docs\/[0-9a-f-]{36}$/;
