import { devDocDate } from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  fakeRepository,
  type FakeDevDocs,
  replyDevDocs,
} from '@/shared/testing/fake-dev-docs';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { stubShellApi } from '@/shared/testing/fake-shell';
import { type ApiCall, HttpMethod } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';
import { OWNER_SHELL, renderAt } from '@/routes/testing/render-route';

const DOCS_PATH = '/w/polaris/p/ATLAS/docs';
const TEAM_PATH = '/workspaces/polaris';
const TEAM = {
  id: '0193a000-0000-7000-8000-0000000000aa',
  slug: 'polaris',
  name: 'Polaris 팀',
  role: 'owner' as const,
};

function stubDevDocs(store: FakeDevDocs) {
  const projects = readProjects(fakeProjects());
  return stubShellApi(OWNER_SHELL, (call: ApiCall) => {
    if (call.path === TEAM_PATH) {
      return { body: TEAM };
    }
    return replyDevDocs(store, call) ?? projects(call);
  });
}

function areaNav(screen: Awaited<ReturnType<typeof renderAt>>['screen']) {
  return screen.getByRole('navigation', { name: '영역 목록' });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('개발 문서 트리', () => {
  useViewport({ width: 1280, height: 800 });

  it('레포 2개: 폴더를 레포를 골라 만들고 새 문서가 트리에 보인다', async () => {
    const store: FakeDevDocs = {
      repositories: [
        fakeRepository('FE', 'org/atlas-web'),
        fakeRepository('BE', 'org/atlas-api'),
      ],
      branches: [],
    };
    const calls = stubDevDocs(store);
    const { screen, router } = await renderAt(DOCS_PATH);
    const nav = areaNav(screen);
    await expect
      .element(nav.getByRole('heading', { name: /BE/ }))
      .toBeVisible();

    await nav.getByRole('button', { name: '새 브랜치 폴더' }).click();
    const branchDialog = screen.getByRole('dialog', { name: '새 브랜치 폴더' });
    await branchDialog.getByRole('combobox', { name: '레포' }).click();
    await screen.getByRole('option', { name: 'BE · org/atlas-api' }).click();
    await branchDialog
      .getByRole('textbox', { name: '브랜치 이름' })
      .fill('feat/21-chat-api');
    await branchDialog.getByRole('button', { name: '만들기' }).click();
    await expect.element(nav.getByText('feat-21-chat-api')).toBeVisible();
    expect(calls.find((call) => call.method === HttpMethod.Post)?.body).toEqual(
      { name: 'feat/21-chat-api', repositoryId: store.repositories[1]?.id },
    );

    await nav.getByRole('link', { name: '새 문서' }).click();
    const docDialog = screen.getByRole('dialog', { name: '새 문서' });
    await docDialog.getByRole('combobox', { name: '레포' }).click();
    await screen.getByRole('option', { name: 'BE · org/atlas-api' }).click();
    await expect
      .element(docDialog.getByRole('combobox', { name: '브랜치 폴더' }))
      .toHaveTextContent('feat/21-chat-api');
    await docDialog
      .getByRole('textbox', { name: '제목' })
      .fill('채팅 API 분석');
    await expect
      .element(docDialog.getByLabelText('파일명 미리보기'))
      .toHaveTextContent(
        `BE / feat-21-chat-api / Design / ${devDocDate(new Date())}-채팅-api-분석`,
      );
    await docDialog.getByRole('button', { name: '만들기' }).click();

    await expect
      .element(nav.getByRole('link', { name: '2026-12-22-채팅-api-분석' }))
      .toBeVisible();
    await expect
      .element(screen.getByLabelText('문서 경로'))
      .toHaveTextContent(
        'BE / feat-21-chat-api / Design / 2026-12-22-채팅-api-분석',
      );
    expect(router.state.location.pathname).toMatch(
      new RegExp(`^${DOCS_PATH}/[0-9a-f-]{36}$`),
    );
  });

  it('레포가 0~1개면 레포 머리를 숨긴다', async () => {
    const store: FakeDevDocs = {
      repositories: [fakeRepository('FE', 'org/atlas-web')],
      branches: [],
    };
    stubDevDocs(store);
    const { screen } = await renderAt(DOCS_PATH);
    const nav = areaNav(screen);
    await expect
      .element(nav.getByRole('heading', { name: '공통 문서' }))
      .toBeVisible();
    await expect
      .element(nav.getByRole('heading', { name: /FE/ }))
      .not.toBeInTheDocument();

    await nav.getByRole('button', { name: '새 브랜치 폴더' }).click();
    const dialog = screen.getByRole('dialog', { name: '새 브랜치 폴더' });
    await expect
      .element(dialog.getByRole('combobox', { name: '레포' }))
      .not.toBeInTheDocument();
    await expect
      .element(dialog.getByText('레포 FE · org/atlas-web'))
      .toBeVisible();
  });
});
