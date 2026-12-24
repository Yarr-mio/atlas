import type { ProjectGitHubApp, ProjectRepository } from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { captureEvents } from '@/shared/testing/capture-events';
import {
  fakeCommonDocs,
  type FakeDevDocs,
  fakeRepository,
} from '@/shared/testing/fake-dev-docs';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { stubShellApi } from '@/shared/testing/fake-shell';
import { type ApiCall, HttpMethod } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';
import { OWNER_SHELL, renderAt } from '@/routes/testing/render-route';

const SETTINGS = '/w/polaris/p/ATLAS/settings';
const PROJECT_API = '/workspaces/polaris/projects/ATLAS';
const APP: ProjectGitHubApp = {
  url: 'https://github.com/apps/atlas-test/installations/new',
  issueAutoTransition: true,
};
/** 주소의 # 뒤만 바뀌어 테스트 화면을 떠나지 않는다 */
const AUTHORIZE_HASH = '#github-authorize';
const SWITCH = 'GitHub에 맞춰 이슈 상태 바꾸기';

const manual = (): ProjectRepository => fakeRepository('FE', 'org/atlas-web');
const installed = (): ProjectRepository => ({
  ...fakeRepository('BE', 'org/atlas-api'),
  source: 'github_app',
});

/** F09가 부르는 API: 레포 목록 · App 연결 시작 · 자동 전환 저장 */
function stubSettings(store: Partial<FakeDevDocs>) {
  const docs: FakeDevDocs = {
    common: fakeCommonDocs(),
    repositories: [],
    branches: [],
    ...store,
  };
  const projects = readProjects(fakeProjects());
  const calls = stubShellApi(OWNER_SHELL, (call: ApiCall) => {
    if (call.path === `${PROJECT_API}/repositories`) {
      return {
        body: { items: docs.repositories, githubApp: docs.githubApp ?? null },
      };
    }
    if (call.path.endsWith('/github-app')) {
      return { body: { url: `${window.location.href}${AUTHORIZE_HASH}` } };
    }
    if (call.path === PROJECT_API && call.method === HttpMethod.Patch) {
      docs.githubApp = {
        ...APP,
        ...(call.body as Pick<ProjectGitHubApp, 'issueAutoTransition'>),
      };
      return projects({ ...call, method: HttpMethod.Get });
    }
    return projects(call);
  });
  return { docs, calls };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', window.location.pathname);
});

describe('F09 GitHub App', () => {
  useViewport({ width: 1280, height: 1000 });

  it('기능이 꺼져 있으면 수동 등록만 보이고 버튼 · 스위치가 없다', async () => {
    stubSettings({ repositories: [manual()] });
    const { screen } = await renderAt(SETTINGS);
    await expect.element(screen.getByText('수동 등록')).toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: 'FE App 설치' }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole('switch', { name: SWITCH }))
      .not.toBeInTheDocument();
  });

  it('수동 등록 레포는 App 설치를 누르면 서버가 준 GitHub 주소로 나간다', async () => {
    const repository = manual();
    const { calls } = stubSettings({
      repositories: [repository],
      githubApp: APP,
    });
    const { screen } = await renderAt(SETTINGS);
    await expect.element(screen.getByText('수동 등록')).toBeVisible();
    await screen.getByRole('button', { name: 'FE App 설치' }).click();
    await expect.poll(() => window.location.hash).toBe(AUTHORIZE_HASH);
    expect(calls).toContainEqual({
      method: HttpMethod.Post,
      path: `${PROJECT_API}/repositories/${repository.id}/github-app`,
      body: undefined,
    });
  });

  it('설치된 레포는 배지와 App 설정 링크를 보인다', async () => {
    stubSettings({ repositories: [installed()], githubApp: APP });
    const { screen } = await renderAt(SETTINGS);
    await expect.element(screen.getByText('App 설치됨')).toBeVisible();
    await expect
      .element(screen.getByRole('link', { name: 'BE App 설정' }))
      .toHaveAttribute('href', APP.url);
    await expect
      .element(screen.getByRole('button', { name: 'BE App 설치' }))
      .not.toBeInTheDocument();
  });

  it('설치가 해제되면 새로 고침 없이 수동 등록으로 바뀐다', async () => {
    const events = captureEvents();
    const { docs } = stubSettings({
      repositories: [installed()],
      githubApp: APP,
    });
    const { screen } = await renderAt(SETTINGS);
    await expect.element(screen.getByText('App 설치됨')).toBeVisible();
    const [repository] = docs.repositories;
    docs.repositories = [{ ...repository!, source: 'manual' }];
    events.changed('project_repository', repository!.id);
    await expect.element(screen.getByText('수동 등록')).toBeVisible();
  });

  it('자동 상태 전환을 끄면 바로 저장하고 다시 켤 수 있다', async () => {
    const { calls } = stubSettings({
      repositories: [installed()],
      githubApp: APP,
    });
    const { screen } = await renderAt(SETTINGS);
    const toggle = screen.getByRole('switch', { name: SWITCH });
    await expect.element(toggle).toHaveAttribute('aria-checked', 'true');
    await toggle.click();
    await expect.element(toggle).toHaveAttribute('aria-checked', 'false');
    await toggle.click();
    await expect.element(toggle).toHaveAttribute('aria-checked', 'true');
    expect(
      calls
        .filter(({ method }) => method === HttpMethod.Patch)
        .map(({ body }) => body),
    ).toEqual([{ issueAutoTransition: false }, { issueAutoTransition: true }]);
  });

  it('GitHub에서 돌아온 결과를 알리고, 닫으면 주소에서도 지운다', async () => {
    stubSettings({ repositories: [manual()], githubApp: APP });
    const { screen, router } = await renderAt(`${SETTINGS}?github=no_access`);
    const notice = screen.getByText('이 레포에 접근할 수 없어', {
      exact: false,
    });
    await expect.element(notice).toBeVisible();
    await screen.getByRole('button', { name: '알림 닫기' }).click();
    await expect.element(notice).not.toBeInTheDocument();
    expect(router.state.location.search).toEqual({});
  });

  it('연결 요청이 만료돼 첫 화면으로 돌아오면 누르던 설정 화면에서 알린다', async () => {
    stubSettings({ repositories: [manual()], githubApp: APP });
    const { screen, router } = await renderAt(SETTINGS);
    await expect.element(screen.getByText('수동 등록')).toBeVisible();
    await router.navigate({ to: '/', search: { github: 'expired' } });
    await expect
      .element(screen.getByText('연결 요청을 확인하지 못해', { exact: false }))
      .toBeVisible();
    expect(router.state.location.pathname).toBe(SETTINGS);
  });
});
