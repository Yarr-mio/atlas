import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { type FakeShell, stubShellApi } from '@/shared/testing/fake-shell';
import { type ApiCall, type ApiReply } from '@/shared/testing/stub-api';
import { renderAt } from '@/routes/testing/render-route';
import { useViewport } from '@/shared/testing/viewport';

const PROJECT_PATH = '/w/polaris/p/ATLAS';
const TEAM_PATH = '/workspaces/polaris';
const MEMBERS_PATH = '/workspaces/polaris/members';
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
    return projects(call);
  };
}

beforeEach(() => {
  stubShellApi(SHELL, qaShellApi());
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('QA 버그 리포트 자리', () => {
  useViewport({ width: 1280, height: 800 });

  it('목록과 상세 주소는 준비 중 화면을 연다', async () => {
    const bugs = await renderAt(`${PROJECT_PATH}/qa/bugs`);
    await expect
      .element(bugs.screen.getByRole('heading', { name: '버그 리포트' }))
      .toBeVisible();
    await expect.element(bugs.screen.getByText('준비 중')).toBeVisible();
    await expect
      .element(bugs.screen.getByRole('navigation', { name: '경로' }))
      .toHaveTextContent('/QA/버그 리포트');
    await bugs.screen.unmount();
    const report = await renderAt(`${PROJECT_PATH}/qa/bugs/BUG-12`);
    await expect
      .element(report.screen.getByRole('heading', { name: 'BUG-12' }))
      .toBeVisible();
    await expect.element(report.screen.getByText('준비 중')).toBeVisible();
  });
});
