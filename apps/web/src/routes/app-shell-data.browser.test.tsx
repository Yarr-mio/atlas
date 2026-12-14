import {
  type Project,
  SSE_EVENT_NAME,
  type SseEntity,
  type SseOp,
} from '@polaris/schema';
import {
  createMemoryHistory,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { routeTree } from '@/routes/route-tree';
import { createQueryClient } from '@/shared/query/query-client';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { type FakeShell, stubShellApi } from '@/shared/testing/fake-shell';
import { type ApiReply } from '@/shared/testing/stub-api';

const TEAM = 'polaris';
const ATLAS = 'ATLAS';
const PROJECT_PATH = `/w/${TEAM}/p/${ATLAS}`;
const SETTINGS_PATH = '/me/settings';
const OUTSIDE_TEAM = 'outside-team';
const RECENT_PROJECTS_KEY = 'polaris.recent-projects';

/** 앱 틀이 연 SSE. 테스트가 이벤트를 흘려보낸다 */
const sources: EventSource[] = [];

function fakeShell(): FakeShell {
  return {
    me: { name: '민석', email: 'minseok@example.com' },
    workspaces: [
      { slug: 'polaris', name: 'Polaris 팀', role: 'owner' },
      { slug: 'side', name: 'Side 팀', role: 'member' },
    ],
  };
}

interface Fixture {
  shell: FakeShell;
  store: Map<string, Project[]>;
}

/** 다른 팀 주소의 API는 답하지 않는다(로딩이 끝나지 않음) */
function stubAppApi(): Fixture {
  const shell = fakeShell();
  const store = fakeProjects();
  const projects = readProjects(store);
  stubShellApi(shell, (call) =>
    call.path.startsWith(`/workspaces/${OUTSIDE_TEAM}/`)
      ? new Promise<ApiReply>(() => undefined)
      : projects(call),
  );
  return { shell, store };
}

async function renderAt(path: string) {
  const router = createRouter({
    routeTree,
    context: { queryClient: createQueryClient() },
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  const screen = await render(<RouterProvider router={router} />);
  return { screen, router };
}

/** 지금 열린 polaris 팀 SSE로 변경 알림 하나를 보낸다 */
async function emit(entity: SseEntity, op: SseOp) {
  await expect
    .poll(() => sources.some((item) => item.url.includes('/polaris/events')))
    .toBe(true);
  const source = sources.findLast((item) =>
    item.url.includes('/polaris/events'),
  );
  const event = {
    entity,
    op,
    id: crypto.randomUUID(),
    workspaceId: crypto.randomUUID(),
    at: new Date().toISOString(),
  };
  source?.dispatchEvent(
    new MessageEvent(SSE_EVENT_NAME, { data: JSON.stringify(event) }),
  );
}

function newProject(key: string, name: string): Project {
  return {
    id: crypto.randomUUID(),
    key,
    name,
    agentDirectEdit: false,
    createdAt: '2026-12-14T00:00:00.000Z',
  };
}

beforeEach(() => {
  sources.length = 0;
  const Base = globalThis.EventSource;
  vi.stubGlobal(
    'EventSource',
    class extends Base {
      constructor(...args: ConstructorParameters<typeof EventSource>) {
        super(...args);
        sources.push(this);
      }
    },
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('앱 틀 데이터 실시간 반영', () => {
  it('팀 이름 변경 이벤트 하나로 사이드바 팀 이름이 새로고침 없이 바뀐다', async () => {
    const { shell } = stubAppApi();
    const { screen } = await renderAt(`${PROJECT_PATH}/docs`);
    await expect
      .element(screen.getByRole('button', { name: /Polaris 팀/ }))
      .toBeVisible();

    shell.workspaces = shell.workspaces.map((item) =>
      item.slug === TEAM ? { ...item, name: 'Polaris 본부' } : item,
    );
    await emit('workspace', 'updated');

    await expect
      .element(screen.getByRole('button', { name: /Polaris 본부/ }))
      .toBeVisible();
  });

  it('새 프로젝트 이벤트 하나로 프로젝트 목록에 나타난다', async () => {
    const { store } = stubAppApi();
    const { screen } = await renderAt(`${PROJECT_PATH}/docs`);
    await screen.getByRole('button', { name: 'ATLAS' }).click();
    await expect
      .element(screen.getByRole('menuitemradio', { name: /MIO/ }))
      .toBeVisible();

    store.set(TEAM, [
      ...(store.get(TEAM) ?? []),
      newProject('NOVA', '새 프로젝트'),
    ]);
    await emit('project', 'created');

    await expect
      .element(screen.getByRole('menuitemradio', { name: /NOVA/ }))
      .toBeVisible();
  });
});

describe('마지막 프로젝트 기억 (#55)', () => {
  it('프로젝트 → 개인 설정 → 새로고침 뒤에도 사이드바에 그 프로젝트가 보인다', async () => {
    stubAppApi();
    const first = await renderAt(`${PROJECT_PATH}/docs`);
    await expect
      .element(first.screen.getByRole('button', { name: 'ATLAS' }))
      .toBeVisible();
    await first.router.navigate({ href: SETTINGS_PATH });
    await expect
      .element(first.screen.getByRole('heading', { name: '개인 설정' }))
      .toBeVisible();
    await first.screen.unmount();

    const reloaded = await renderAt(SETTINGS_PATH);
    await expect
      .element(reloaded.screen.getByRole('heading', { name: '개인 설정' }))
      .toBeVisible();
    await expect
      .element(reloaded.screen.getByRole('button', { name: 'ATLAS' }))
      .toBeVisible();
    await expect
      .element(reloaded.screen.getByRole('link', { name: '프로젝트 설정' }))
      .toBeVisible();
  });

  it('기억한 프로젝트가 지워지면 사이드바에서 빠지고 기억에서도 잊는다', async () => {
    const { store } = stubAppApi();
    const first = await renderAt(`${PROJECT_PATH}/docs`);
    await expect
      .element(first.screen.getByRole('button', { name: 'ATLAS' }))
      .toBeVisible();
    await first.screen.unmount();

    const { screen } = await renderAt(SETTINGS_PATH);
    await expect
      .element(screen.getByRole('button', { name: 'ATLAS' }))
      .toBeVisible();

    store.set(
      TEAM,
      (store.get(TEAM) ?? []).filter((item) => item.key !== ATLAS),
    );
    await emit('project', 'deleted');

    await expect
      .element(screen.getByRole('button', { name: '모든 프로젝트' }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('link', { name: '프로젝트 설정' }))
      .not.toBeInTheDocument();
    await expect
      .poll(() => localStorage.getItem(RECENT_PROJECTS_KEY))
      .not.toContain(ATLAS);
  });

  it('팀별로 기억한다: 다른 팀 프로젝트를 연 뒤에도 그 팀 B01 사이드바는 그 팀 프로젝트', async () => {
    stubAppApi();
    const { screen, router } = await renderAt(`${PROJECT_PATH}/docs`);
    await expect
      .element(screen.getByRole('button', { name: 'ATLAS' }))
      .toBeVisible();
    await router.navigate({ href: '/w/side/p/TOY/docs' });
    await expect
      .element(screen.getByRole('button', { name: 'TOY' }))
      .toBeVisible();

    await router.navigate({ href: '/w/polaris/projects' });
    await expect
      .element(screen.getByRole('heading', { name: '프로젝트' }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('link', { name: '프로젝트 설정' }))
      .toHaveAttribute('href', '/w/polaris/p/ATLAS/settings');
  });
});

describe('다른 팀 주소', () => {
  it('응답을 기다리는 동안에도 팀 칸에 주소의 slug가 보이지 않고 내 팀이 보인다', async () => {
    stubAppApi();
    const { screen } = await renderAt(
      `/w/${OUTSIDE_TEAM}/p/OUTSIDE/planning/prd`,
    );
    await expect
      .element(screen.getByRole('button', { name: /Polaris 팀/ }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: '모든 프로젝트' }))
      .toBeVisible();
    expect(document.body.textContent).not.toContain(OUTSIDE_TEAM);
    expect(localStorage.getItem(RECENT_PROJECTS_KEY) ?? '').not.toContain(
      'OUTSIDE',
    );
  });
});
