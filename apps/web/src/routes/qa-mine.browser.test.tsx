import type { QaTask } from '@polaris/schema';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  bugTask,
  caseTask,
  TASK_ROW_ID,
  TASK_SHEET_ID,
  testTask,
} from '@/shared/testing/fake-qa-tasks';
import { renderAt } from '@/routes/testing/render-route';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { type FakeShell, stubShellApi } from '@/shared/testing/fake-shell';
import { type ApiCall, type ApiReply } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';

const PROJECT_PATH = '/w/polaris/p/ATLAS';
const TEAM_PATH = '/workspaces/polaris';
const MEMBERS_PATH = '/workspaces/polaris/members';
const TASKS_PATH = '/workspaces/polaris/projects/ATLAS/qa-tasks';
const ME_ID = '0193f6b0-0000-7000-8000-000000000001';
const SHELL: FakeShell = {
  me: { id: ME_ID, name: '하늘', email: 'haneul@example.com' },
  workspaces: [{ slug: 'polaris', name: 'Polaris 팀', role: 'owner' }],
};
const TEAM = {
  id: '0193a000-0000-7000-8000-0000000000aa',
  slug: 'polaris',
  name: 'Polaris 팀',
  role: 'owner' as const,
};

const TASKS: QaTask[] = [
  bugTask({ urgent: true, reopened: true, fixRound: 1 }),
  bugTask({
    id: '0193f6b0-0000-7000-8000-0000000000b2',
    key: 'BUG-15',
    title: '문구 오타',
    kind: 'reverify',
    status: 'awaiting_reverify',
    fixRound: 1,
    qaCaseKey: null,
  }),
  bugTask({
    id: '0193f6b0-0000-7000-8000-0000000000b3',
    key: 'BUG-16',
    title: '버튼 안 눌림',
    kind: 'assign',
    qaCaseKey: null,
  }),
  caseTask(),
  testTask(),
];

function qaShellApi(tasks: readonly QaTask[]) {
  const projects = readProjects(fakeProjects());
  return (call: ApiCall): ApiReply => {
    if (call.path === TEAM_PATH) {
      return { body: TEAM };
    }
    if (call.path === MEMBERS_PATH) {
      return { body: { items: [] } };
    }
    if (call.path === TASKS_PATH) {
      return { body: { items: tasks } };
    }
    return projects(call);
  };
}

beforeEach(() => {
  stubShellApi(SHELL, qaShellApi(TASKS));
});

afterEach(() => {
  vi.restoreAllMocks();
});

async function renderMine() {
  const view = await renderAt(`${PROJECT_PATH}/qa/mine`);
  await expect
    .element(view.screen.getByRole('table', { name: '내 할 일' }))
    .toBeVisible();
  return view;
}

describe('L12 내 할 일', () => {
  useViewport({ width: 1280, height: 800 });

  it('QA 건, TC, 리포트를 한 표로 보이고 긴급 리포트를 표시한다', async () => {
    const { screen, router } = await renderAt(`${PROJECT_PATH}/qa`);
    await screen
      .getByRole('navigation', { name: '영역 목록' })
      .getByRole('link', { name: '내 할 일' })
      .click();
    expect(router.state.location.pathname).toBe(`${PROJECT_PATH}/qa/mine`);
    await expect
      .element(screen.getByRole('combobox', { name: '할 일' }))
      .toHaveTextContent('할 일: 전체');
    const row = (name: RegExp) => screen.getByRole('row', { name });
    await expect
      .element(row(/BUG-12/).getByText('긴급: 동의 풀림'))
      .toBeVisible();
    await expect.element(row(/BUG-12/).getByText('재오픈')).toBeVisible();
    await expect.element(row(/BUG-15/).getByText('1차 해결')).toBeVisible();
    await expect
      .element(row(/저장 목록/).getByText('TC 8 / 14 실행'))
      .toBeVisible();
    await expect.element(row(/TC-02/).getByText('미실행')).toBeVisible();
  });

  it.each([
    ['담당', /저장 목록 개편/],
    ['테스트', /뒤로가기 후 동의 유지/],
    ['재검증', /문구 오타/],
    ['수정', /동의 풀림/],
    ['할당 필요', /버튼 안 눌림/],
  ])('%s 필터는 그 종류만 보인다', async (label, title) => {
    const { screen } = await renderMine();
    await screen.getByRole('combobox', { name: '할 일' }).click();
    await screen.getByRole('option', { name: `할 일: ${label}` }).click();
    await expect
      .element(screen.getByRole('link', { name: title }))
      .toBeVisible();
    expect(
      screen.getByRole('table', { name: '내 할 일' }).getByRole('link').all(),
    ).toHaveLength(1);
  });

  it.each([
    ['QA 건', [/저장 목록 개편/]],
    ['TC', [/뒤로가기 후 동의 유지/]],
    ['리포트', [/동의 풀림/, /문구 오타/, /버튼 안 눌림/]],
  ])('분류 %s만 보인다', async (label, titles) => {
    const { screen } = await renderMine();
    await screen.getByRole('combobox', { name: '분류' }).click();
    await screen.getByRole('option', { name: `분류: ${label}` }).click();
    for (const title of titles) {
      await expect
        .element(screen.getByRole('link', { name: title }))
        .toBeVisible();
    }
    expect(
      screen.getByRole('table', { name: '내 할 일' }).getByRole('link').all(),
    ).toHaveLength(titles.length);
  });

  it('분류를 바꾸면 맞지 않는 할 일 선택은 전체로 돌아간다', async () => {
    const { screen } = await renderMine();
    const group = screen.getByRole('combobox', { name: '분류' });
    const kind = screen.getByRole('combobox', { name: '할 일' });
    await kind.click();
    await screen.getByRole('option', { name: '할 일: 수정' }).click();
    await group.click();
    await screen.getByRole('option', { name: '분류: TC' }).click();
    await expect.element(kind).toHaveTextContent('할 일: 전체');
    await kind.click();
    expect(screen.getByRole('option').all()).toHaveLength(2);
  });

  it.each([
    [/저장 목록 개편/, '/qa/QA-3', {}],
    [
      /뒤로가기 후 동의 유지/,
      '/qa/QA-3',
      { sheet: TASK_SHEET_ID, row: TASK_ROW_ID },
    ],
    [/문구 오타/, '/qa/bugs/BUG-15', {}],
    [/버튼 안 눌림/, '/qa/bugs/BUG-16', {}],
  ])('%s를 누르면 해당 화면으로 간다', async (title, path, search) => {
    const { screen, router } = await renderMine();
    await screen.getByRole('link', { name: title }).click();
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe(`${PROJECT_PATH}${path}`),
    );
    expect(router.state.location.search).toEqual(search);
  });

  it('남은 일이 없으면 안내를 보인다', async () => {
    stubShellApi(SHELL, qaShellApi([]));
    const { screen } = await renderAt(`${PROJECT_PATH}/qa/mine`);
    await expect
      .element(screen.getByText('남은 할 일이 없습니다'))
      .toBeVisible();
  });
});
