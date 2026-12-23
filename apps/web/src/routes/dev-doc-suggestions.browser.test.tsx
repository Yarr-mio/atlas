import type {
  LinkTarget,
  PlanningSuggestion,
  PlanningSuggestionReason,
} from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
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
import { useViewport } from '@/shared/testing/viewport';

const NEW_DOC_PATH = '/w/polaris/p/ATLAS/docs/new';
const SUGGESTIONS = '/dev-links/suggestions?';
const PLANNING_LINKS = '/planning-links';
const TEAM_PATH = '/workspaces/polaris';
const TEAM = {
  id: '0193a000-0000-7000-8000-0000000000aa',
  slug: 'polaris',
  name: 'Polaris 팀',
  role: 'owner' as const,
};
const NO_CONTENT = 204;
const CONFLICT = 409;
const SERVER_ERROR = 500;
const REJECTED = '기획 문서에 저장할 수 없는 내용이 있습니다.';
const NEW_TITLE = '채팅 API 설계';
const OTHER_DOC = '2026-12-01-다른-문서';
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

const SEND = suggestion(
  '채팅 메시지 보내기',
  [
    { kind: 'branch_issue', issueKeys: ['ATLAS-21'] },
    { kind: 'folder_docs', count: 2 },
  ],
  { code: 'FR-04' },
);
const LIST = suggestion('채팅 목록', [{ kind: 'folder_docs', count: 1 }], {
  code: 'FR-05',
});
const ROOM = suggestion('채팅방', [{ kind: 'title' }], {
  kind: 'screen',
  documentKind: 'screens',
});

const refOf = ({ target: { documentId, itemKey } }: PlanningSuggestion) => ({
  documentId,
  itemKey,
});

interface Replies {
  suggest?: (call: ApiCall) => ApiReply | Promise<ApiReply>;
  link?: (call: ApiCall) => ApiReply | Promise<ApiReply>;
}

async function openDialog({
  suggest = () => ({ body: { items: [SEND, LIST, ROOM] } }),
  link = () => ({ status: NO_CONTENT }),
}: Replies = {}) {
  const store: FakeDevDocs = {
    common: fakeCommonDocs(),
    repositories: [],
    branches: [
      fakeBranch('feat/ATLAS-21-chat', { docs: [fakeDoc('plan', OTHER_DOC)] }),
      fakeBranch('feat/other'),
    ],
  };
  const projects = readProjects(fakeProjects());
  const calls = stubShellApi(OWNER_SHELL, (call: ApiCall) => {
    if (call.path === TEAM_PATH) {
      return { body: TEAM };
    }
    if (call.path.includes(SUGGESTIONS)) {
      return suggest(call);
    }
    if (call.path.endsWith(PLANNING_LINKS)) {
      return call.method === HttpMethod.Post
        ? link(call)
        : { body: { items: [] } };
    }
    return replyDevDocs(store, call) ?? projects(call);
  });
  const { screen, router } = await renderAt(NEW_DOC_PATH);
  const dialog = screen.getByRole('dialog', { name: '새 문서' });
  return {
    screen,
    dialog,
    section: dialog.getByRole('region', { name: '기획 연결 제안' }),
    create: dialog.getByRole('button', { name: '만들기' }),
    title: dialog.getByRole('textbox', { name: '제목' }),
    /** 잇는 요청이 간 문서 id(겹침 없이) */
    linkedDocs: () => [
      ...new Set(
        calls
          .filter(
            ({ method, path }) =>
              method === HttpMethod.Post && path.endsWith(PLANNING_LINKS),
          )
          .map(({ path }) => path.split('/').at(-2)),
      ),
    ],
    createdId: () =>
      store.branches[0]?.docs.find(({ title: name }) => name === NEW_TITLE)?.id,
    linked: () =>
      calls
        .filter(
          ({ method, path }) =>
            method === HttpMethod.Post && path.endsWith(PLANNING_LINKS),
        )
        .map(({ body }) => body),
    createdDocs: () =>
      calls.filter(
        ({ method, path }) =>
          method === HttpMethod.Post && path.endsWith('/dev-docs'),
      ).length,
    location: () => router.state.location.pathname,
  };
}

const DOC_PAGE = /\/docs\/[0-9a-f-]{36}$/;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('새 문서 창의 기획 연결 제안(D03 · D-17)', () => {
  useViewport({ width: 1280, height: 800 });

  it('근거 태그를 모두 보이고, 브랜치 이슈 후보만 미리 체크한다', async () => {
    const { section } = await openDialog();
    const box = (name: RegExp) => section.getByRole('checkbox', { name });
    await expect
      .element(
        box(
          /^FR-04 · 채팅 메시지 보내기\s*브랜치 이슈 ATLAS-21\s*같은 폴더 문서 2개가 연결$/,
        ),
      )
      .toBeChecked();
    await expect
      .element(box(/^FR-05 · 채팅 목록\s*같은 폴더 문서 1개가 연결$/))
      .not.toBeChecked();
    await expect.element(box(/^화면 · 채팅방\s*제목 일치$/)).not.toBeChecked();
  });

  it('체크한 항목만 만든 문서에 잇고 그 문서로 간다', async () => {
    const { section, title, create, linked, location } = await openDialog();
    await section.getByRole('checkbox', { name: /FR-04/ }).click();
    await section.getByRole('checkbox', { name: /FR-05/ }).click();
    await section.getByRole('checkbox', { name: /채팅방/ }).click();
    await title.fill(NEW_TITLE);
    await create.click();
    await expect.poll(location).toMatch(DOC_PAGE);
    expect(linked()).toEqual([refOf(LIST), refOf(ROOM)]);
  });

  it('후보가 없으면 절을 숨기고 문서만 만든다', async () => {
    const suggest = vi.fn(() => ({ body: { items: [] } }));
    const { section, title, create, linked, location } = await openDialog({
      suggest,
    });
    await title.fill('설계');
    await vi.waitFor(() => expect(suggest).toHaveBeenCalled());
    await expect.element(section).not.toBeInTheDocument();
    await create.click();
    await expect.poll(location).toMatch(DOC_PAGE);
    expect(linked()).toEqual([]);
  });

  it('제안을 못 불러와도 문서는 만들어진다', async () => {
    const suggest = vi.fn(() => ({ status: SERVER_ERROR }));
    const { section, title, create, location } = await openDialog({ suggest });
    await vi.waitFor(() => expect(suggest).toHaveBeenCalled());
    await title.fill('설계');
    await expect.element(section).not.toBeInTheDocument();
    await create.click();
    await expect.poll(location).toMatch(DOC_PAGE);
  });

  it('폴더를 바꾸면 앞 폴더의 후보는 새 답을 기다리지 않고 사라진다', async () => {
    let first = true;
    const { screen, dialog, section } = await openDialog({
      suggest: () => {
        if (first) {
          first = false;
          return { body: { items: [SEND] } };
        }
        return new Promise<ApiReply>(() => undefined);
      },
    });
    await expect.element(section).toBeVisible();
    await dialog.getByRole('combobox', { name: /위치/ }).click();
    await screen.getByRole('option', { name: 'feat/other' }).click();
    await expect.element(section).not.toBeInTheDocument();
  });

  it('공통 문서에는 제안이 없다', async () => {
    const { screen, dialog, section } = await openDialog();
    await expect.element(section).toBeVisible();
    await dialog.getByRole('combobox', { name: /위치/ }).click();
    await screen.getByRole('option', { name: '공통 문서' }).click();
    await expect.element(section).not.toBeInTheDocument();
  });

  it('연결이 실패하면 알리고, 다시 시도하면 못 이은 것만 잇는다(문서는 하나)', async () => {
    let broken = true;
    const { dialog, section, title, create, linked, createdDocs, location } =
      await openDialog({
        link: ({ body }) =>
          broken && (body as LinkTarget).itemKey === LIST.target.itemKey
            ? {
                status: CONFLICT,
                body: { code: 'dev_link.save_rejected', detail: REJECTED },
              }
            : { status: NO_CONTENT },
      });
    await section.getByRole('checkbox', { name: /FR-05/ }).click();
    await title.fill(NEW_TITLE);
    await create.click();
    await expect
      .element(dialog.getByRole('alert'))
      .toHaveTextContent(
        `문서는 만들었지만 기획 항목 1개를 연결하지 못했습니다.${REJECTED}`,
      );
    await expect
      .element(dialog.getByRole('list', { name: '연결하지 못한 기획 항목' }))
      .toHaveTextContent('FR-05 · 채팅 목록');
    expect(location()).toBe(NEW_DOC_PATH);

    broken = false;
    await dialog.getByRole('button', { name: '다시 시도' }).click();
    await expect.poll(location).toMatch(DOC_PAGE);
    expect(linked()).toEqual([refOf(SEND), refOf(LIST), refOf(LIST)]);
    expect(createdDocs()).toBe(1);
  });

  it('잇는 도중에 창을 닫고 다른 문서로 가도, 고른 항목은 모두 만든 문서에 이어지고 화면은 그대로다', async () => {
    const held: ((reply: ApiReply) => void)[] = [];
    const opened = await openDialog({
      link: () => new Promise<ApiReply>((resolve) => held.push(resolve)),
    });
    const { screen, dialog, section, title, create, location } = opened;
    await section.getByRole('checkbox', { name: /FR-05/ }).click();
    await title.fill(NEW_TITLE);
    await create.click();
    await expect.poll(() => held.length).toBe(1);
    await dialog.getByRole('button', { name: '취소' }).click();
    await screen.getByRole('link', { name: OTHER_DOC }).click();
    await expect.poll(location).toMatch(DOC_PAGE);
    const elsewhere = location();

    held[0]?.({ status: NO_CONTENT });
    await expect.poll(() => held.length).toBe(2);
    held[1]?.({ status: NO_CONTENT });
    await expect
      .element(screen.getByRole('heading', { name: OTHER_DOC, level: 1 }))
      .toBeVisible();
    expect(opened.linked()).toEqual([refOf(SEND), refOf(LIST)]);
    expect(opened.linkedDocs()).toEqual([opened.createdId()]);
    expect(elsewhere).not.toContain(opened.createdId());
    expect(location()).toBe(elsewhere);
  });

  it('연결이 실패한 뒤 문서 열기를 누르면 만든 문서로 간다', async () => {
    const { dialog, title, create, section, location } = await openDialog({
      link: () => ({ status: SERVER_ERROR }),
    });
    await expect.element(section).toBeVisible();
    await title.fill('설계');
    await create.click();
    await dialog.getByRole('button', { name: '문서 열기' }).click();
    await expect.poll(location).toMatch(DOC_PAGE);
  });
});
