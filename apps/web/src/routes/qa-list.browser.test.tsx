import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { type FakeShell, stubShellApi } from '@/shared/testing/fake-shell';
import { type ApiCall, type ApiReply } from '@/shared/testing/stub-api';
import { renderAt } from '@/routes/testing/render-route';
import { useViewport } from '@/shared/testing/viewport';

const PROJECT_PATH = '/w/polaris/p/ATLAS';
const TEAM_PATH = '/workspaces/polaris';
const MEMBERS_PATH = '/workspaces/polaris/members';
const QA_CASES_PATH = '/workspaces/polaris/projects/ATLAS/qa-cases';
const SHELL: FakeShell = {
  me: { name: '민석', email: 'minseok@example.com' },
  workspaces: [{ slug: 'polaris', name: 'Polaris 팀', role: 'owner' }],
};
const TEAM = {
  id: '0193a000-0000-7000-8000-0000000000aa',
  slug: 'polaris',
  name: 'Polaris 팀',
  role: 'owner' as const,
};
const HANEUL = {
  userId: '0193f6b0-0000-7000-8000-000000000001',
  name: '하늘',
  email: 'haneul@example.com',
  avatarUrl: null,
  role: 'member' as const,
};

function qaShellApi() {
  const projects = readProjects(fakeProjects());
  return (call: ApiCall): ApiReply => {
    if (call.path === TEAM_PATH) {
      return { body: TEAM };
    }
    if (call.path === MEMBERS_PATH) {
      return { body: { items: [HANEUL] } };
    }
    if (call.path === QA_CASES_PATH) {
      return { body: { items: [] } };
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

describe('QA 목록 주소', () => {
  useViewport({ width: 1280, height: 800 });

  it('사이드바 새 QA 건과 ?new=1은 만들기 모달을 연다', async () => {
    const { screen, router } = await renderAt(`${PROJECT_PATH}/qa`);
    await expect
      .element(
        screen
          .getByRole('navigation', { name: '영역 목록' })
          .getByRole('link', { name: '버그 리포트' }),
      )
      .toBeVisible();
    await expect
      .element(
        screen
          .getByRole('navigation', { name: '영역 목록' })
          .getByRole('link', { name: '내 할 일' }),
      )
      .toBeVisible();
    await screen
      .getByRole('navigation', { name: '영역 목록' })
      .getByRole('link', { name: '새 QA 건' })
      .click();
    await expect
      .element(screen.getByRole('dialog', { name: '새 QA 건' }))
      .toBeVisible();
    expect(router.state.location.search).toEqual({ new: '1' });

    await screen.getByRole('button', { name: '취소' }).click();
    await expect
      .element(screen.getByRole('dialog', { name: '새 QA 건' }))
      .not.toBeInTheDocument();
    expect(router.state.location.search).toEqual({});

    await screen.unmount();
    const again = await renderAt(`${PROJECT_PATH}/qa?new=1`);
    await expect
      .element(again.screen.getByRole('dialog', { name: '새 QA 건' }))
      .toBeVisible();
  });

  it.each([
    ['/qa', 'QA 건'],
    ['/qa/bugs', '버그 리포트'],
    ['/qa/bugs/BUG-3', '버그 리포트'],
    ['/qa/incidents', '장애 리포트'],
    ['/qa/incidents/INC-1', '장애 리포트'],
    ['/qa/mine', '내 할 일'],
    ['/qa/QA-3', 'QA 건'],
    ['/qa?new=1', '새 QA 건'],
  ])('%s에서는 사이드바 %s만 선택된다', async (path, name) => {
    const { screen } = await renderAt(`${PROJECT_PATH}${path}`);
    const nav = screen.getByRole('navigation', { name: '영역 목록' });
    await expect
      .element(nav.getByRole('link', { name, exact: true }))
      .toHaveAttribute('aria-current', 'page');
    const current = nav.element().querySelectorAll('[aria-current="page"]');
    expect([...current].map((link) => link.textContent)).toEqual([name]);
  });
});
