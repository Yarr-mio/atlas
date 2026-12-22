import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeCommonDocs, replyDevDocs } from '@/shared/testing/fake-dev-docs';
import { fakeIssues, replyIssues } from '@/shared/testing/fake-issues';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { stubShellApi } from '@/shared/testing/fake-shell';
import type { ApiCall } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';
import { OWNER_SHELL, renderAt } from '@/routes/testing/render-route';

const PROJECT_PATH = '/w/polaris/p/ATLAS';
const DOCS_PATH = `${PROJECT_PATH}/docs`;
const TEAM_PATH = '/workspaces/polaris';
const TEAM = {
  id: '0193a000-0000-7000-8000-0000000000aa',
  slug: 'polaris',
  name: 'Polaris 팀',
  role: 'owner' as const,
};

function stubIssues() {
  const issues = fakeIssues();
  const devDocs = { common: fakeCommonDocs(), repositories: [], branches: [] };
  const projects = readProjects(fakeProjects());
  stubShellApi(OWNER_SHELL, (call: ApiCall) => {
    if (call.path === TEAM_PATH) {
      return { body: TEAM };
    }
    return (
      replyIssues(issues, call) ?? replyDevDocs(devDocs, call) ?? projects(call)
    );
  });
  return issues;
}

type Screen = Awaited<ReturnType<typeof renderAt>>['screen'];

async function openIssuesMenu(screen: Screen, item: string) {
  await screen.getByRole('button', { name: '이슈' }).click();
  await screen.getByRole('menuitem', { name: item }).click();
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('상단 바 이슈 메뉴(L11 · QA-6)', () => {
  useViewport({ width: 1280, height: 800 });

  it('보드 · 목록 · 팀 현황 · 내 이슈로 가고, 사이드바는 직전 영역(개발)을 그대로 둔다', async () => {
    stubIssues();
    const { screen, router } = await renderAt(DOCS_PATH);
    const nav = () => screen.getByRole('navigation', { name: '영역 목록' });
    await expect
      .element(nav().getByRole('region', { name: '공통 문서' }))
      .toBeVisible();

    await openIssuesMenu(screen, '보드');
    expect(router.state.location.pathname).toBe(`${PROJECT_PATH}/issues`);
    await expect
      .element(screen.getByRole('heading', { name: '보드', level: 1 }))
      .toBeVisible();
    await expect
      .element(nav().getByRole('region', { name: '공통 문서' }))
      .toBeVisible();

    await openIssuesMenu(screen, '목록');
    expect(router.state.location.pathname).toBe(`${PROJECT_PATH}/issues/list`);
    await openIssuesMenu(screen, '팀 현황');
    expect(router.state.location.pathname).toBe(`${PROJECT_PATH}/issues/team`);
    await openIssuesMenu(screen, '내 이슈');
    expect(router.state.location.search).toEqual({ assignee: 'me' });
    await expect
      .element(screen.getByRole('heading', { name: '내 이슈', level: 1 }))
      .toBeVisible();
    await expect
      .element(nav().getByRole('region', { name: '공통 문서' }))
      .toBeVisible();
  });

  it('새 이슈를 만들면 그 이슈로 간다', async () => {
    const issues = stubIssues();
    const { screen, router } = await renderAt(DOCS_PATH);

    await openIssuesMenu(screen, '새 이슈');
    const dialog = screen.getByRole('dialog', { name: '새 이슈' });
    await dialog
      .getByRole('textbox', { name: '제목' })
      .fill('재연결 상태 표시');
    await dialog
      .getByRole('textbox', { name: '설명' })
      .fill('끊기면 입력창 위에 보인다');
    await dialog.getByRole('button', { name: '만들기' }).click();

    await expect
      .element(screen.getByRole('heading', { name: '재연결 상태 표시' }))
      .toBeVisible();
    expect(router.state.location.pathname).toBe(
      `${PROJECT_PATH}/issues/ATLAS-1`,
    );
    expect(issues.created).toEqual([
      expect.objectContaining({
        title: '재연결 상태 표시',
        bodyMd: '끊기면 입력창 위에 보인다',
        status: 'todo',
        priority: 'medium',
        labelIds: [],
        parentNumber: null,
      }),
    ]);
  });

  it.each(['atlas-1', 'OTHER-1', 'ATLAS-9'])(
    '잘못된 키 · 없는 이슈(%s)는 볼 수 없음 안내',
    async (key) => {
      stubIssues();
      const { screen } = await renderAt(`${PROJECT_PATH}/issues/${key}`);
      await expect
        .element(screen.getByText('이 문서를 볼 수 없습니다'))
        .toBeVisible();
    },
  );
});
