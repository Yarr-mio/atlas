import { RouterProvider } from '@tanstack/react-router';
import {
  fakeBranch,
  fakeCommonDocs,
  fakeDoc,
  fakeRepository,
  type FakeDevDocs,
  replyDevDocs,
} from '@/shared/testing/fake-dev-docs';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { replyShell } from '@/shared/testing/fake-shell';
import { type ApiCall, stubApi } from '@/shared/testing/stub-api';
import {
  OWNER_SHELL,
  type renderAt,
  routerAt,
} from '@/routes/testing/render-route';

/** 개발 문서 사이드바 브라우저 테스트(필터 · 폴더 접기)가 같이 쓰는 가짜 팀 · 트리 */
export const DOCS_PATH = '/w/polaris/p/ATLAS/docs';
const TEAM_PATH = '/workspaces/polaris';
const ME_PATH = '/me';
export const ME = {
  id: '0193a000-0000-7000-8000-0000000000e1',
  name: '민석',
  email: 'minseok@example.com',
  avatarUrl: null,
};
const OTHER = { userId: crypto.randomUUID(), name: '지수' };
const TEAM = {
  id: '0193a000-0000-7000-8000-0000000000aa',
  slug: 'polaris',
  name: 'Polaris 팀',
  role: 'owner' as const,
};

/** /me id를 고정해 내 담당을 볼 수 있게 한다 */
export function stubDevDocs(store: FakeDevDocs) {
  const projects = readProjects(fakeProjects());
  return stubApi((call: ApiCall) => {
    if (call.path === ME_PATH) {
      return { body: ME };
    }
    if (call.path === TEAM_PATH) {
      return { body: TEAM };
    }
    return (
      replyShell(OWNER_SHELL, call) ??
      replyDevDocs(store, call) ??
      projects(call)
    );
  });
}

/** 공통 문서: 고정 4종(담당 없음) + 내 담당 자유 문서(todo) + 남 담당 자유 문서(done) */
function commonDocs() {
  const free = (
    fileName: string,
    assigneeId: string,
    status: 'todo' | 'done',
  ) => ({
    id: crypto.randomUUID(),
    kind: 'markdown' as const,
    title: fileName,
    fileName,
    assigneeIds: [assigneeId],
    status,
  });
  return [
    ...fakeCommonDocs(),
    free('2026-12-20-내-메모', ME.id, 'todo'),
    free('2026-12-21-남-메모', OTHER.userId, 'done'),
  ];
}

export function twoFolders(): FakeDevDocs {
  return {
    common: commonDocs(),
    repositories: [fakeRepository('FE', 'org/atlas-web')],
    branches: [
      fakeBranch('feat/mine', {
        assignees: [{ userId: ME.id, name: ME.name }],
        docs: [
          fakeDoc('plan', '2026-12-20-계획', { status: 'todo' }),
          fakeDoc('work_log', '2026-12-21-정리', { status: 'done' }),
        ],
      }),
      fakeBranch('feat/other', {
        assignees: [OTHER],
        docs: [fakeDoc('design', '2026-12-19-분석', { status: 'todo' })],
      }),
    ],
  };
}

export function areaNav(
  screen: Awaited<ReturnType<typeof renderAt>>['screen'],
) {
  return screen.getByRole('navigation', { name: '영역 목록' });
}

export type Screen = Awaited<ReturnType<typeof renderAt>>['screen'];

/** 필터 칩을 눌러 한 팝오버를 연다 */
export async function openFilters(screen: Screen, chip: string) {
  await areaNav(screen).getByRole('button', { name: chip }).click();
  return screen.getByRole('dialog', { name: '트리 필터' });
}

export async function reload(screen: Screen, path = DOCS_PATH) {
  await screen.rerender(
    <RouterProvider key={crypto.randomUUID()} router={routerAt(path)} />,
  );
}
