import {
  createMemoryHistory,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { routeTree } from '@/routes/route-tree';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { stubApi } from '@/shared/testing/stub-api';

const PROJECT_PATH = '/w/polaris/p/ATLAS';

async function renderAt(path: string) {
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  const screen = await render(<RouterProvider router={router} />);
  return { screen, router };
}

function pathname(router: { state: { location: { pathname: string } } }) {
  return router.state.location.pathname;
}

beforeEach(() => {
  stubApi(readProjects(fakeProjects()));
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
      .element(screen.getByRole('heading', { name: '보류된 페이지' }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('navigation', { name: '영역 목록' }))
      .toBeEmptyDOMElement();
  });

  it('QA 아래 모든 경로에 보류된 페이지 안내가 뜬다', async () => {
    const { screen } = await renderAt(`${PROJECT_PATH}/qa/bugs/BUG-12`);
    await expect
      .element(screen.getByRole('heading', { name: '보류된 페이지' }))
      .toBeVisible();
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

  it('계정 메뉴의 개인 설정은 /me/settings로 간다', async () => {
    const { screen, router } = await renderAt(`${PROJECT_PATH}/planning/prd`);
    await screen.getByRole('button', { name: '민석' }).click();
    await screen.getByRole('menuitem', { name: '개인 설정' }).click();
    await expect.poll(() => pathname(router)).toBe('/me/settings');
  });
});
