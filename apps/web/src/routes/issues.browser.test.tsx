import type { LinkTarget } from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { seedIssue } from '@/shared/testing/fake-issues';
import { useViewport } from '@/shared/testing/viewport';
import { renderAt } from '@/routes/testing/render-route';
import { PROJECT_PATH, stubIssues } from '@/routes/testing/stub-issues';
import { tokenColor } from '@/ui/testing/token-color';

const DOCS_PATH = `${PROJECT_PATH}/docs`;
const REQUIREMENT: LinkTarget = {
  documentId: '0193a000-0000-7000-8000-0000000000b1',
  itemKey: '0193a000-0000-7000-8000-0000000000b2',
  documentKind: 'prd',
  kind: 'requirement',
  label: '재연결 안내',
  code: 'FR-1',
  deleted: false,
};
const REQUIREMENT_TEXT = 'PRD FR-1 · 재연결 안내';
type Screen = Awaited<ReturnType<typeof renderAt>>['screen'];

function issuesButton(screen: Screen) {
  return screen.getByRole('button', { name: '이슈', exact: true });
}

function backgroundOf(button: ReturnType<typeof issuesButton>) {
  return getComputedStyle(button.element()).backgroundColor;
}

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

  it.each([
    ['보드', '/issues'],
    ['목록', '/issues/list'],
    ['팀 현황', '/issues/team'],
    ['이슈 상세', '/issues/ATLAS-1'],
  ])('%s에서는 이슈 버튼이 선택 상태다', async (_name, path) => {
    seedIssue(stubIssues(), 'ATLAS', { title: '첫 이슈' });
    const { screen } = await renderAt(`${PROJECT_PATH}${path}`);
    const button = issuesButton(screen);
    await expect.element(button).toHaveAttribute('aria-current', 'page');
    expect(backgroundOf(button)).toBe(tokenColor('surface-hover'));
  });

  it('이슈 화면을 벗어나면 선택 상태가 풀린다', async () => {
    stubIssues();
    const { screen } = await renderAt(`${PROJECT_PATH}/issues`);
    const button = issuesButton(screen);
    await expect.element(button).toHaveAttribute('aria-current', 'page');

    await screen.getByRole('link', { name: '휴지통' }).click();
    await expect.element(button).not.toHaveAttribute('aria-current');
    expect(backgroundOf(button)).not.toBe(tokenColor('surface-hover'));
  });

  it.each([
    ['기획', '/planning/prd'],
    ['개발', '/docs'],
    ['QA', '/qa'],
  ])('%s 영역에서 이슈로 가도 사이드바 영역이 그대로다', async (area, path) => {
    stubIssues();
    const { screen, router } = await renderAt(`${PROJECT_PATH}${path}`);
    for (const item of ['보드', '목록', '팀 현황', '내 이슈']) {
      await openIssuesMenu(screen, item);
      expect(router.state.location.pathname).toContain('/issues');
      await expect
        .element(
          screen
            .getByRole('navigation', { name: '영역', exact: true })
            .getByRole('link', { name: area }),
        )
        .toHaveAttribute('aria-current', 'page');
    }
  });

  it('연 적 있는 프로젝트가 없으면 프로젝트 밖에서 눌리지 않는다', async () => {
    stubIssues();
    const { screen } = await renderAt('/w/polaris/projects');
    await expect.element(issuesButton(screen)).toBeDisabled();
  });

  it('프로젝트 밖에서는 직전 프로젝트의 이슈로 간다', async () => {
    stubIssues();
    const { screen, router } = await renderAt(DOCS_PATH);
    await expect.element(issuesButton(screen)).toBeEnabled();
    await router.navigate({ to: '/w/$ws/projects', params: { ws: 'polaris' } });
    await expect
      .element(screen.getByRole('heading', { name: '프로젝트', exact: true }))
      .toBeVisible();
    await expect
      .element(issuesButton(screen))
      .not.toHaveAttribute('aria-current');

    await openIssuesMenu(screen, '보드');
    expect(router.state.location.pathname).toBe(`${PROJECT_PATH}/issues`);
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

  it('보드 열의 ＋는 그 열의 상태가 골라진 새 이슈 창을 연다. 열 목록 이름은 다섯 열이 같은 모양이다', async () => {
    const issues = stubIssues();
    seedIssue(issues, 'ATLAS', { title: '첫 이슈' });
    const { screen, router } = await renderAt(`${PROJECT_PATH}/issues`);
    for (const status of ['backlog', 'todo', 'in_progress', 'in_review']) {
      await expect
        .element(screen.getByRole('list', { name: `${status} 카드` }))
        .toBeInTheDocument();
    }
    await expect
      .element(screen.getByRole('list', { name: 'done 카드' }))
      .toBeInTheDocument();

    await screen.getByRole('button', { name: 'in_review에 새 이슈' }).click();
    const dialog = screen.getByRole('dialog', { name: '새 이슈' });
    await expect
      .element(dialog.getByRole('combobox', { name: '상태' }))
      .toHaveTextContent('in_review');
    await dialog.getByRole('button', { name: '취소' }).click();
    expect(router.state.location.search).toEqual({});
  });

  it('라벨을 창 안에서 새로 만들어 붙이고, 계속 만들기면 창을 비우고 그대로 둔다', async () => {
    const issues = stubIssues();
    const { screen, router } = await renderAt(
      `${PROJECT_PATH}/issues?new=in_progress`,
    );
    const dialog = screen.getByRole('dialog', { name: '새 이슈' });
    const title = dialog.getByRole('textbox', { name: '제목' });
    await title.fill('첫 번째');
    await dialog.getByRole('button', { name: '라벨: 없음' }).click();
    const labels = screen.getByRole('dialog', { name: '라벨', exact: true });
    await labels.getByRole('textbox', { name: '새 라벨 이름' }).fill('api');
    await labels.getByRole('button', { name: '만들기' }).click();
    await expect
      .element(labels.getByRole('checkbox', { name: 'api' }))
      .toBeChecked();
    await userEvent.keyboard('{Escape}');
    await expect
      .element(dialog.getByRole('button', { name: '라벨: api' }))
      .toBeVisible();

    await dialog.getByRole('checkbox', { name: '계속 만들기' }).click();
    await dialog.getByRole('button', { name: '만들기', exact: true }).click();
    await expect
      .element(dialog.getByText('ATLAS-1 이슈를 만들었습니다.'))
      .toBeVisible();
    await expect.element(title).toHaveValue('');
    await expect.element(title).toHaveFocus();
    await expect
      .element(dialog.getByRole('button', { name: '라벨: 없음' }))
      .toBeVisible();
    await title.fill('두 번째');
    await userEvent.keyboard('{Enter}');
    await expect
      .element(dialog.getByText('ATLAS-2 이슈를 만들었습니다.'))
      .toBeVisible();
    expect(router.state.location.pathname).toBe(`${PROJECT_PATH}/issues`);
    expect(issues.created).toEqual([
      expect.objectContaining({
        title: '첫 번째',
        status: 'in_progress',
        labelIds: [issues.labels[0]?.id],
      }),
      expect.objectContaining({
        title: '두 번째',
        status: 'in_progress',
        labelIds: [],
      }),
    ]);
  });

  it('기획 항목을 이어 만들면 이은 채로 그 이슈로 간다', async () => {
    const issues = stubIssues();
    issues.detail.planning.push(REQUIREMENT);
    const { screen, router } = await renderAt(`${PROJECT_PATH}/issues?new=1`);
    const dialog = screen.getByRole('dialog', { name: '새 이슈' });
    await dialog.getByRole('textbox', { name: '제목' }).fill('기획 연결');
    await dialog.getByRole('button', { name: '기획 연결' }).click();
    await screen
      .getByRole('list', { name: '기획 후보' })
      .getByRole('button', { name: REQUIREMENT_TEXT })
      .click();
    await expect
      .element(dialog.getByRole('list', { name: '고른 연결' }))
      .toHaveTextContent(`기획${REQUIREMENT_TEXT}`);
    await dialog.getByRole('button', { name: '만들기', exact: true }).click();

    await expect
      .poll(() => router.state.location.pathname)
      .toBe(`${PROJECT_PATH}/issues/ATLAS-1`);
    expect(issues.detail.links).toMatchObject([{ target: REQUIREMENT }]);
  });

  it('문서를 이어 만들고, 잇기가 실패하면 알린 뒤 만든 이슈로 간다', async () => {
    const issues = stubIssues();
    const [good, bad] = issues.common;
    issues.detail.docs[good!.id] = good!.title;
    const { screen, router } = await renderAt(`${PROJECT_PATH}/issues?new=1`);
    const dialog = screen.getByRole('dialog', { name: '새 이슈' });
    await dialog.getByRole('textbox', { name: '제목' }).fill('연결');
    for (const doc of [good!, bad!]) {
      await dialog.getByRole('button', { name: '문서 연결' }).click();
      await screen
        .getByRole('list', { name: '개발 문서 후보' })
        .getByRole('button', { name: doc.title, exact: true })
        .click();
    }
    await expect
      .element(dialog.getByRole('button', { name: `${bad!.title} 빼기` }))
      .toBeVisible();
    await dialog.getByRole('button', { name: '만들기', exact: true }).click();

    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent(
        `ATLAS-1 이슈는 만들었지만 잇지 못한 것이 있습니다: ${bad!.title}. 이슈의 연결 탭에서 다시 이을 수 있습니다.`,
      );
    expect(issues.detail.links.map((link) => link.kind)).toEqual(['dev_doc']);
    expect(issues.created).toHaveLength(1);
    await screen.getByRole('button', { name: '만든 이슈로 가기' }).click();
    await expect
      .poll(() => router.state.location.pathname)
      .toBe(`${PROJECT_PATH}/issues/ATLAS-1`);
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
