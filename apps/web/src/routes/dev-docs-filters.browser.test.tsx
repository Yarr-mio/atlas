import { RouterProvider } from '@tanstack/react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  fakeCommonDocs,
  fakeBranch,
  fakeDoc,
  fakeRepository,
  type FakeDevDocs,
  replyDevDocs,
} from '@/shared/testing/fake-dev-docs';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { replyShell } from '@/shared/testing/fake-shell';
import { type ApiCall, HttpMethod, stubApi } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';
import { OWNER_SHELL, renderAt, routerAt } from '@/routes/testing/render-route';

const DOCS_PATH = '/w/polaris/p/ATLAS/docs';
const TEAM_PATH = '/workspaces/polaris';
const ME_PATH = '/me';
const ME = {
  id: '0193a000-0000-7000-8000-0000000000e1',
  name: '민석',
  email: 'minseok@example.com',
  avatarUrl: null,
};
const OTHER = { userId: crypto.randomUUID(), name: '지수' };
const TEAM = {
  id: '0193a000-0000-7000-8000-0000000000aa',
  slug: 'polaris',
  name: 'Polaris 팀',
  role: 'owner' as const,
};

/** /me id를 고정해 내 담당을 볼 수 있게 한다 */
function stubDevDocs(store: FakeDevDocs) {
  const projects = readProjects(fakeProjects());
  return stubApi((call: ApiCall) => {
    if (call.path === ME_PATH) {
      return { body: ME };
    }
    if (call.path === TEAM_PATH) {
      return { body: TEAM };
    }
    return (
      replyShell(OWNER_SHELL, call) ??
      replyDevDocs(store, call) ??
      projects(call)
    );
  });
}

/** 공통 문서: 고정 4종(담당 없음) + 내 담당 자유 문서(todo) + 남 담당 자유 문서(done) */
function commonDocs() {
  const free = (
    fileName: string,
    assigneeId: string,
    status: 'todo' | 'done',
  ) => ({
    id: crypto.randomUUID(),
    kind: 'markdown' as const,
    title: fileName,
    fileName,
    assigneeIds: [assigneeId],
    status,
  });
  return [
    ...fakeCommonDocs(),
    free('2026-12-20-내-메모', ME.id, 'todo'),
    free('2026-12-21-남-메모', OTHER.userId, 'done'),
  ];
}

function twoFolders(): FakeDevDocs {
  return {
    common: commonDocs(),
    repositories: [fakeRepository('FE', 'org/atlas-web')],
    branches: [
      fakeBranch('feat/mine', {
        assignees: [{ userId: ME.id, name: ME.name }],
        docs: [
          fakeDoc('plan', '2026-12-20-계획', { status: 'todo' }),
          fakeDoc('work_log', '2026-12-21-정리', { status: 'done' }),
        ],
      }),
      fakeBranch('feat/other', {
        assignees: [OTHER],
        docs: [fakeDoc('design', '2026-12-19-분석', { status: 'todo' })],
      }),
    ],
  };
}

function areaNav(screen: Awaited<ReturnType<typeof renderAt>>['screen']) {
  return screen.getByRole('navigation', { name: '영역 목록' });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('개발 문서 트리 필터(D04)', () => {
  useViewport({ width: 1280, height: 800 });

  it('공통 문서 묶음: 내 담당이면 내가 담당인 문서만, 상태 필터는 자유 문서에만', async () => {
    stubDevDocs(twoFolders());
    const { screen } = await renderAt(DOCS_PATH);
    const common = areaNav(screen).getByRole('region', { name: '공통 문서' });
    await expect
      .element(common.getByRole('link', { name: '2026-12-21-남-메모' }))
      .toBeVisible();

    await areaNav(screen).getByRole('button', { name: '내 담당' }).click();
    await expect
      .element(common.getByRole('link', { name: '2026-12-21-남-메모' }))
      .not.toBeInTheDocument();
    await expect
      .element(common.getByRole('link', { name: 'API 명세' }))
      .not.toBeInTheDocument();
    expect(
      common
        .getByRole('link')
        .elements()
        .map((link) => link.textContent),
    ).toEqual(['2026-12-20-내-메모']);
  });

  it('내 담당이면 내 폴더만 보이고 새로 열어도 유지된다', async () => {
    const store = twoFolders();
    const calls = stubDevDocs(store);
    const first = await renderAt(DOCS_PATH);
    const nav = areaNav(first.screen);
    await expect.element(nav.getByText('feat-other')).toBeVisible();

    await nav.getByRole('button', { name: '내 담당' }).click();
    await expect.element(nav.getByText('feat-other')).not.toBeInTheDocument();
    await expect.element(nav.getByText('feat-mine')).toBeVisible();
    await vi.waitFor(() => expect(store.filter?.mine).toBe(true));
    expect(
      calls.some(
        (call) =>
          call.method === HttpMethod.Put &&
          call.path.endsWith('/dev-doc-filter'),
      ),
    ).toBe(true);

    await first.screen.rerender(
      <RouterProvider key="reload" router={routerAt(DOCS_PATH)} />,
    );
    const navAgain = areaNav(first.screen);
    await expect.element(navAgain.getByText('feat-mine')).toBeVisible();
    await expect
      .element(navAgain.getByRole('button', { name: '내 담당' }))
      .toHaveAttribute('aria-pressed', 'true');
    await expect
      .element(navAgain.getByText('feat-other'))
      .not.toBeInTheDocument();
  });

  it('상태를 고르면 그 상태 문서와 그 폴더만 보인다', async () => {
    stubDevDocs(twoFolders());
    const { screen } = await renderAt(DOCS_PATH);
    const nav = areaNav(screen);
    await expect.element(nav.getByText('2026-12-19-분석')).toBeVisible();

    await nav.getByRole('combobox', { name: '상태' }).click();
    await screen.getByRole('option', { name: '완료' }).click();
    await expect.element(nav.getByText('2026-12-21-정리')).toBeVisible();
    await expect
      .element(nav.getByText('2026-12-20-계획'))
      .not.toBeInTheDocument();
    await expect.element(nav.getByText('feat-other')).not.toBeInTheDocument();
  });

  it('레포가 1개면 레포 칩이 없고 2개면 보인다', async () => {
    const store = twoFolders();
    stubDevDocs(store);
    const one = await renderAt(DOCS_PATH);
    const nav = areaNav(one.screen);
    await expect.element(nav.getByText('feat-mine')).toBeVisible();
    await expect
      .element(nav.getByRole('combobox', { name: '레포' }))
      .not.toBeInTheDocument();
    store.repositories.push(fakeRepository('BE', 'org/atlas-api'));
    await one.screen.rerender(
      <RouterProvider key="reload" router={routerAt(DOCS_PATH)} />,
    );
    await expect
      .element(areaNav(one.screen).getByRole('combobox', { name: '레포' }))
      .toBeVisible();
  });

  it('보관 폴더는 "보관된 폴더 보기"를 켤 때만 보인다', async () => {
    const store = twoFolders();
    store.branches.push(fakeBranch('old/done', { archived: true }));
    stubDevDocs(store);
    const { screen } = await renderAt(DOCS_PATH);
    const nav = areaNav(screen);
    await expect.element(nav.getByText('feat-mine')).toBeVisible();
    await expect.element(nav.getByText('old-done')).not.toBeInTheDocument();
    await nav.getByRole('checkbox', { name: '보관된 폴더 보기' }).click();
    await expect.element(nav.getByText('old-done')).toBeVisible();
  });
});

describe('속성 패널(D01)', () => {
  useViewport({ width: 1280, height: 800 });

  it('상태를 고르면 저장하고 패널에 보인다', async () => {
    const store = twoFolders();
    const calls = stubDevDocs(store);
    const doc = store.branches[0]?.docs[0];
    const { screen } = await renderAt(`${DOCS_PATH}/${doc?.id ?? ''}`);
    const panel = screen.getByRole('complementary', { name: '속성' });
    await expect.element(panel.getByText('feat/mine')).toBeVisible();

    await panel.getByRole('combobox', { name: '상태' }).click();
    await screen.getByRole('option', { name: '진행 중' }).click();
    await expect
      .element(panel.getByRole('combobox', { name: '상태' }))
      .toHaveTextContent('진행 중');
    expect(
      calls.find(
        (call) =>
          call.method === HttpMethod.Patch && call.path.endsWith('/properties'),
      )?.body,
    ).toEqual({ status: 'in_progress' });
    await expect
      .element(panel.getByText('브랜치 폴더 담당입니다', { exact: false }))
      .toBeVisible();
  });
});
