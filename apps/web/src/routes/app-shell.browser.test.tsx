import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { type FakeShell, stubShellApi } from '@/shared/testing/fake-shell';
import { type ApiReply } from '@/shared/testing/stub-api';
import { renderAt } from '@/routes/testing/render-route';

const PROJECT_PATH = '/w/polaris/p/ATLAS';

const SHELL: FakeShell = {
  me: { name: '민석', email: 'minseok@example.com' },
  workspaces: [
    { slug: 'polaris', name: 'Polaris 팀', role: 'owner' },
    { slug: 'side', name: 'Side 팀', role: 'member' },
  ],
};

function pathname(router: { state: { location: { pathname: string } } }) {
  return router.state.location.pathname;
}

beforeEach(() => {
  stubShellApi(SHELL, readProjects(fakeProjects()));
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('앱 틀', () => {
  it('프로젝트 첫 화면은 기획 문서 PRD로 간다', async () => {
    const { screen, router } = await renderAt(PROJECT_PATH);
    await expect
      .element(screen.getByRole('link', { name: 'PRD' }))
      .toHaveAttribute('aria-current', 'page');
    expect(pathname(router)).toBe(`${PROJECT_PATH}/planning/prd`);
    const list = screen.getByRole('navigation', { name: '영역 목록' });
    await expect
      .element(list.getByRole('link', { name: '화면 설계' }))
      .toBeVisible();
    expect(list.getByRole('link').all()).toHaveLength(5);
    await expect
      .element(screen.getByRole('navigation', { name: '경로' }))
      .toHaveTextContent('/기획 문서/PRD');
  });

  it('세그먼트로 기획 · 개발 · QA 영역을 바꾼다', async () => {
    const { screen, router } = await renderAt(`${PROJECT_PATH}/planning/ia`);
    const segment = screen.getByRole('navigation', { name: '영역' });

    await segment.getByRole('link', { name: '개발' }).click();
    await expect
      .element(segment.getByRole('link', { name: '개발' }))
      .toHaveAttribute('aria-current', 'page');
    expect(pathname(router)).toBe(`${PROJECT_PATH}/docs`);
    await expect
      .element(screen.getByRole('link', { name: 'PRD' }))
      .not.toBeInTheDocument();

    await segment.getByRole('link', { name: 'QA' }).click();
    await expect
      .element(screen.getByRole('heading', { name: 'QA 건' }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('navigation', { name: '경로' }))
      .toHaveTextContent('/QA/QA 건');
    await expect
      .element(
        screen
          .getByRole('navigation', { name: '영역 목록' })
          .getByRole('link', { name: 'QA 건' }),
      )
      .toBeVisible();
  });

  it('QA 버그 리포트 상세 주소에 준비 중 안내가 뜬다', async () => {
    const { screen } = await renderAt(`${PROJECT_PATH}/qa/bugs/BUG-12`);
    await expect
      .element(screen.getByRole('heading', { name: 'BUG-12' }))
      .toBeVisible();
    await expect.element(screen.getByText('준비 중')).toBeVisible();
    await expect
      .element(
        screen
          .getByRole('navigation', { name: '영역' })
          .getByRole('link', { name: 'QA' }),
      )
      .toHaveAttribute('aria-current', 'page');
  });

  it('휴지통으로 가도 세그먼트는 직전 영역을 유지한다', async () => {
    const { screen, router } = await renderAt(`${PROJECT_PATH}/docs`);
    await screen.getByRole('link', { name: '휴지통' }).click();
    await expect
      .element(screen.getByRole('link', { name: '휴지통' }))
      .toHaveAttribute('aria-current', 'page');
    expect(pathname(router)).toBe(`${PROJECT_PATH}/trash`);
    await expect
      .element(
        screen
          .getByRole('navigation', { name: '영역' })
          .getByRole('link', { name: '개발' }),
      )
      .toHaveAttribute('aria-current', 'page');
  });

  it('사이드바를 접고 펼친다', async () => {
    const { screen, router } = await renderAt(`${PROJECT_PATH}/planning/prd`);
    await screen.getByRole('button', { name: '사이드바 접기' }).click();

    await expect
      .element(screen.getByRole('link', { name: 'PRD' }))
      .not.toBeInTheDocument();
    const collapsed = screen.getByRole('navigation', { name: '영역' });
    await expect
      .element(collapsed.getByRole('link', { name: '기획 문서' }))
      .toHaveAttribute('aria-current', 'page');

    await collapsed.getByRole('link', { name: '개발 문서' }).click();
    expect(pathname(router)).toBe(`${PROJECT_PATH}/docs`);
    await expect
      .element(screen.getByRole('button', { name: '사이드바 펼치기' }))
      .toBeVisible();

    await screen.getByRole('button', { name: '사이드바 펼치기' }).click();
    await expect
      .element(screen.getByRole('button', { name: '사이드바 접기' }))
      .toBeVisible();
  });

  it('프로젝트 선택 메뉴에서 다른 프로젝트로 간다', async () => {
    const { screen, router } = await renderAt(`${PROJECT_PATH}/docs`);
    await screen.getByRole('button', { name: 'ATLAS' }).click();
    await screen.getByRole('textbox', { name: '프로젝트 찾기' }).fill('mio');
    await expect
      .element(screen.getByRole('menuitemradio', { name: /ATLAS/ }))
      .not.toBeInTheDocument();
    await screen.getByRole('menuitemradio', { name: /MIO/ }).click();
    await expect
      .element(screen.getByRole('button', { name: 'MIO' }))
      .toBeVisible();
    expect(pathname(router)).toBe('/w/polaris/p/MIO/planning/prd');
  });

  it('팀 선택 메뉴에서 다른 팀의 프로젝트 목록으로 간다', async () => {
    const { screen, router } = await renderAt(`${PROJECT_PATH}/planning/prd`);
    await screen.getByRole('button', { name: /Polaris 팀/ }).click();
    await screen.getByRole('menuitemradio', { name: /Side 팀/ }).click();
    await expect
      .element(screen.getByRole('link', { name: /토이 프로젝트/ }))
      .toBeVisible();
    expect(pathname(router)).toBe('/w/side/projects');
  });

  it('프로젝트 선택 메뉴의 모든 프로젝트 · 새 프로젝트', async () => {
    const { screen, router } = await renderAt(`${PROJECT_PATH}/planning/prd`);
    await screen.getByRole('button', { name: 'ATLAS' }).click();
    await screen.getByRole('menuitem', { name: '모든 프로젝트' }).click();
    await expect
      .element(screen.getByRole('heading', { name: '프로젝트' }))
      .toBeVisible();
    expect(pathname(router)).toBe('/w/polaris/projects');

    await router.navigate({
      to: '/w/$ws/p/$projectKey/planning/$kind',
      params: { ws: 'polaris', projectKey: 'ATLAS', kind: 'prd' },
    });
    await screen.getByRole('button', { name: 'ATLAS' }).click();
    await screen.getByRole('menuitem', { name: '새 프로젝트' }).click();
    await expect
      .element(screen.getByRole('heading', { name: '프로젝트 만들기' }))
      .toBeVisible();
    expect(pathname(router)).toBe('/w/polaris/projects/new');
  });

  it('팀 메뉴에서 팀 설정 · 새 팀 만들기로 간다', async () => {
    const { screen, router } = await renderAt(`${PROJECT_PATH}/planning/prd`);
    await screen.getByRole('button', { name: /Polaris 팀/ }).click();
    await screen.getByRole('menuitem', { name: '팀 설정 · 멤버' }).click();
    await expect.poll(() => pathname(router)).toBe('/w/polaris/settings');

    await router.navigate({ href: PROJECT_PATH });
    await screen.getByRole('button', { name: /Polaris 팀/ }).click();
    await screen.getByRole('menuitem', { name: '새 팀 만들기' }).click();
    await expect.poll(() => pathname(router)).toBe('/w/new');
  });

  it('처음 주소는 첫 팀의 프로젝트 목록, 팀이 없으면 팀 만들기로 간다', async () => {
    const first = await renderAt('/');
    await expect.poll(() => pathname(first.router)).toBe('/w/polaris/projects');
    await first.screen.unmount();

    stubShellApi({ ...SHELL, workspaces: [] }, readProjects(fakeProjects()));
    const empty = await renderAt('/');
    await expect.poll(() => pathname(empty.router)).toBe('/w/new');
  });

  it('로그인 안 한 채 앱 경로에 오면 /login으로 보낸다', async () => {
    stubShellApi(null, readProjects(fakeProjects()));
    const { router } = await renderAt(`${PROJECT_PATH}/docs`);
    await expect.poll(() => pathname(router)).toBe('/login');
  });
});

const ME = {
  id: '0193a000-0000-7000-8000-000000000001',
  name: '민석',
  email: 'minseok@example.com',
  avatarUrl: null,
};
const TEAM = {
  id: '0193a000-0000-7000-8000-0000000000aa',
  slug: 'polaris',
  name: 'Polaris 팀',
  role: 'owner',
};

/** 프로젝트 읽기 + 개인 설정(/me) · 팀 설정(팀 · 멤버) */
function outsideScreensApi() {
  const projects = readProjects(fakeProjects());
  const replies: Record<string, ApiReply> = {
    '/me': { body: ME },
    '/workspaces/polaris': { body: TEAM },
    '/workspaces/polaris/members': { body: { items: [] } },
  };
  return stubShellApi(SHELL, (call) => replies[call.path] ?? projects(call));
}

describe('앱 틀 안의 B01 · 팀 설정 · 개인 설정', () => {
  beforeEach(() => {
    outsideScreensApi();
  });

  it('B01은 직전 프로젝트 사이드바와 함께 그리고, 사이드바로 프로젝트에 돌아간다', async () => {
    const { screen, router } = await renderAt(`${PROJECT_PATH}/planning/ia`);
    await screen.getByRole('button', { name: 'ATLAS' }).click();
    await screen.getByRole('menuitem', { name: '모든 프로젝트' }).click();

    await expect
      .element(screen.getByRole('heading', { name: '프로젝트' }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: '모든 프로젝트' }))
      .toBeVisible();
    await screen.getByRole('link', { name: 'PRD' }).click();
    expect(pathname(router)).toBe(`${PROJECT_PATH}/planning/prd`);
  });

  it('팀 설정은 경로에 팀 설정을 보이고, 상단 바 프로젝트 전환으로 돌아간다', async () => {
    const { screen, router } = await renderAt(`${PROJECT_PATH}/planning/prd`);
    await screen.getByRole('button', { name: /Polaris 팀/ }).click();
    await screen.getByRole('menuitem', { name: '팀 설정 · 멤버' }).click();

    await expect
      .element(screen.getByRole('heading', { name: '팀 설정' }))
      .toBeVisible();
    expect(pathname(router)).toBe('/w/polaris/settings');
    await expect
      .element(screen.getByRole('navigation', { name: '경로' }))
      .toHaveTextContent('/팀 설정');
    await expect
      .element(screen.getByRole('link', { name: '프로젝트 설정' }))
      .toBeVisible();

    await screen.getByRole('button', { name: 'ATLAS' }).click();
    await screen.getByRole('menuitemradio', { name: /MIO/ }).click();
    await expect
      .poll(() => pathname(router))
      .toBe('/w/polaris/p/MIO/planning/prd');
  });

  it('개인 설정은 경로에 개인 설정을 보이고, 사이드바로 프로젝트에 돌아간다', async () => {
    const { screen, router } = await renderAt(`${PROJECT_PATH}/docs`);
    await screen.getByRole('button', { name: '민석' }).click();
    await screen.getByRole('menuitem', { name: '개인 설정' }).click();

    await expect
      .element(screen.getByRole('heading', { name: '개인 설정' }))
      .toBeVisible();
    expect(pathname(router)).toBe('/me/settings');
    await expect
      .element(screen.getByRole('navigation', { name: '경로' }))
      .toHaveTextContent('/개인 설정');
    await expect
      .element(
        screen
          .getByRole('navigation', { name: '영역' })
          .getByRole('link', { name: '개발' }),
      )
      .toHaveAttribute('aria-current', 'page');

    await screen.getByRole('link', { name: '휴지통' }).click();
    expect(pathname(router)).toBe(`${PROJECT_PATH}/trash`);
  });

  it('프로젝트를 거치지 않고 들어오면 팀 · 계정만 보이고, 프로젝트 전환으로 들어간다', async () => {
    const { screen, router } = await renderAt('/w/polaris/settings');
    await expect
      .element(screen.getByRole('heading', { name: '팀 설정' }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('navigation', { name: '영역' }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole('button', { name: /Polaris 팀/ }))
      .toBeVisible();

    await screen.getByRole('button', { name: '모든 프로젝트' }).click();
    await screen.getByRole('menuitemradio', { name: /ATLAS/ }).click();
    await expect
      .poll(() => pathname(router))
      .toBe(`${PROJECT_PATH}/planning/prd`);
    await expect
      .element(screen.getByRole('navigation', { name: '영역' }))
      .toBeVisible();
  });

  it('바로 들어온 개인 설정은 첫 팀을 보인다', async () => {
    const { screen } = await renderAt('/me/settings');
    await expect
      .element(screen.getByRole('heading', { name: '개인 설정' }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: /Polaris 팀/ }))
      .toBeVisible();
  });

  it('사이드바 AI 연결과 계정 메뉴 연결된 앱이 연결된 앱 탭으로 이동한다', async () => {
    const { screen, router } = await renderAt(`${PROJECT_PATH}/docs`);
    const url = () => `${pathname(router)}${router.state.location.searchStr}`;
    await screen.getByRole('link', { name: 'AI 연결' }).click();
    await expect.poll(url).toBe('/me/settings?tab=apps');
    await router.navigate({
      to: '/w/$ws/p/$projectKey/docs',
      params: { ws: 'polaris', projectKey: 'ATLAS' },
    });
    await screen.getByRole('button', { name: '민석' }).click();
    await screen.getByRole('menuitem', { name: '연결된 앱' }).click();
    await expect.poll(url).toBe('/me/settings?tab=apps');
  });
});
