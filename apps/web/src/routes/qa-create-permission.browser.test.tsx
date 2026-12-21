import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { type FakeShell, stubShellApi } from '@/shared/testing/fake-shell';
import { type ApiCall, type ApiReply } from '@/shared/testing/stub-api';
import { renderAt } from '@/routes/testing/render-route';
import { useViewport } from '@/shared/testing/viewport';

vi.mock('@/features/qa/lib/can-create', () => ({
  canCreateQa: () => false,
}));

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

function qaShellApi() {
  const projects = readProjects(fakeProjects());
  return (call: ApiCall): ApiReply => {
    if (call.path === TEAM_PATH) {
      return { body: TEAM };
    }
    if (call.path === MEMBERS_PATH) {
      return { body: { items: [] } };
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

describe('QA 만들기 권한 주소', () => {
  useViewport({ width: 1280, height: 800 });

  it('qa.create가 없으면 사이드바 새 QA 건이 없고 ?new=1도 모달을 열지 않는다', async () => {
    const { screen } = await renderAt(`${PROJECT_PATH}/qa?new=1`);
    await expect
      .element(screen.getByRole('heading', { name: 'QA 건' }))
      .toBeVisible();
    await expect
      .element(
        screen
          .getByRole('navigation', { name: '영역 목록' })
          .getByRole('link', { name: '새 QA 건' }),
      )
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole('button', { name: '새 QA 건' }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole('dialog', { name: '새 QA 건' }))
      .not.toBeInTheDocument();
  });
});
