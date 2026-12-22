import type { QaCase } from '@polaris/schema';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderAt } from '@/routes/testing/render-route';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { type FakeShell, stubShellApi } from '@/shared/testing/fake-shell';
import { type ApiCall, type ApiReply } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';

const PROJECT_PATH = '/w/polaris/p/ATLAS';
const TEAM_PATH = '/workspaces/polaris';
const MEMBERS_PATH = '/workspaces/polaris/members';
const LIST_PATH = '/workspaces/polaris/projects/ATLAS/qa-cases';
const ME_ID = '0193f6b0-0000-7000-8000-000000000001';
const OTHER_ID = '0193f6b0-0000-7000-8000-000000000002';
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

function qaCase(name: string, assigneeId: string): QaCase {
  return {
    id: crypto.randomUUID(),
    seq: 1,
    key: 'QA-1',
    name,
    scale: 'full',
    status: 'first_test',
    dueOn: null,
    build: null,
    refs: [],
    targets: [],
    assignees: [{ userId: assigneeId, name: '담당' }],
    createdBy: { userId: assigneeId, name: '담당' },
    createdAt: '2026-12-10T00:00:00.000Z',
    updatedAt: '2026-12-10T00:00:00.000Z',
  };
}

function qaShellApi() {
  const projects = readProjects(fakeProjects());
  return (call: ApiCall): ApiReply => {
    if (call.path === TEAM_PATH) {
      return { body: TEAM };
    }
    if (call.path === MEMBERS_PATH) {
      return { body: { items: [] } };
    }
    if (call.path === LIST_PATH) {
      return {
        body: {
          items: [qaCase('내 건', ME_ID), qaCase('남의 건', OTHER_ID)],
        },
      };
    }
    if (call.path.endsWith('/tc-workbook')) {
      return {
        status: 404,
        body: { detail: 'TC 통합 문서를 찾을 수 없습니다.' },
      };
    }
    return projects(call);
  };
}

beforeEach(() => {
  stubShellApi(SHELL, qaShellApi());
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('L12 내 할 일', () => {
  useViewport({ width: 1280, height: 800 });

  it('담당한 QA 건과 빈 리포트 건을 전체로 보인다', async () => {
    const { screen, router } = await renderAt(`${PROJECT_PATH}/qa`);
    await screen
      .getByRole('navigation', { name: '영역 목록' })
      .getByRole('link', { name: '내 할 일' })
      .click();
    expect(router.state.location.pathname).toBe(`${PROJECT_PATH}/qa/mine`);
    await expect
      .element(screen.getByRole('heading', { name: '내 할 일' }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('combobox', { name: '할 일' }))
      .toHaveTextContent('할 일: 전체');
    await expect
      .element(screen.getByRole('heading', { name: 'QA 건' }))
      .toBeVisible();
    await expect.element(screen.getByText('내 건')).toBeVisible();
    await expect.element(screen.getByText('남의 건')).not.toBeInTheDocument();
    await expect
      .element(screen.getByRole('heading', { name: '리포트 건' }))
      .toBeVisible();
    await expect
      .element(screen.getByText('작성한 리포트가 없습니다'))
      .toBeVisible();

    await screen.getByRole('combobox', { name: '할 일' }).click();
    await screen.getByRole('option', { name: '할 일: 리포트 건' }).click();
    await expect
      .element(screen.getByRole('heading', { name: 'QA 건' }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole('heading', { name: '리포트 건' }))
      .toBeVisible();
  });
});
