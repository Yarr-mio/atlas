import { devDocDate } from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  fakeBranch,
  fakeCommonDocs,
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

/** 상단 바 경로 칸(D2): 앞의 `/`를 뺀 글 */
function topBarCrumbs(screen: { container: HTMLElement }): string[] {
  const nav = screen.container.ownerDocument.querySelector(
    'nav[aria-label="경로"]',
  );
  return [...(nav?.querySelectorAll('li') ?? [])].map((item) =>
    (item.textContent ?? '').replace(/^\//, '').trim(),
  );
}

describe('개발 문서 트리', () => {
  useViewport({ width: 1280, height: 800 });

  it('레포 2개: 폴더를 레포를 골라 만들고 새 문서가 트리에 보인다', async () => {
    const store: FakeDevDocs = {
      common: fakeCommonDocs(),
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
      .poll(() => topBarCrumbs(screen))
      .toEqual(['개발 문서', 'BE', 'feat-21-chat-api', 'Design']);
    expect(router.state.location.pathname).toMatch(
      new RegExp(`^${DOCS_PATH}/[0-9a-f-]{36}$`),
    );
  });

  it('레포가 0~1개면 레포 머리를 숨긴다', async () => {
    const store: FakeDevDocs = {
      common: fakeCommonDocs(),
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

  it('공통 문서 묶음: 트리 맨 위 고정 4종 → 자유 문서, + 로 만든 문서가 트리에 보인다', async () => {
    const store: FakeDevDocs = {
      common: fakeCommonDocs(),
      repositories: [],
      branches: [fakeBranch('feat/a')],
    };
    const calls = stubDevDocs(store);
    const { screen } = await renderAt(DOCS_PATH);
    const common = areaNav(screen).getByRole('region', { name: '공통 문서' });
    await expect
      .element(common.getByRole('link', { name: 'ERD' }))
      .toBeVisible();
    expect(
      common
        .getByRole('link')
        .elements()
        .map((link) => link.textContent),
    ).toEqual(['API 명세', 'ERD', '아키텍처 개요', '환경 · 배포']);

    await common.getByRole('button', { name: '새 공통 문서' }).click();
    const dialog = screen.getByRole('dialog', { name: '새 공통 문서' });
    await dialog.getByRole('textbox', { name: '제목' }).fill('주간 회의록');
    await expect
      .element(dialog.getByLabelText('파일명'))
      .toHaveTextContent(`공통 / ${devDocDate(new Date())}-주간-회의록`);
    await dialog.getByRole('button', { name: '만들기' }).click();

    await expect
      .element(common.getByRole('link', { name: '2026-12-22-주간-회의록' }))
      .toBeVisible();
    expect(calls.find((call) => call.method === HttpMethod.Post)?.body).toEqual(
      { title: '주간 회의록' },
    );
    await expect
      .poll(() => topBarCrumbs(screen))
      .toEqual(['개발 문서', '공통 문서']);
    await expect.element(screen.getByLabelText('레포')).not.toBeInTheDocument();

    await common.getByRole('link', { name: 'API 명세' }).click();
    await expect
      .element(screen.getByRole('heading', { name: 'API 명세', level: 1 }))
      .toBeVisible();
    await expect
      .element(screen.getByText('이 편집기는 준비 중입니다'))
      .toBeVisible();
    await expect
      .poll(() => topBarCrumbs(screen))
      .toEqual(['개발 문서', '공통 문서']);
    await expect
      .element(screen.getByRole('tabpanel', { name: '속성' }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: 'Markdown 내보내기' }))
      .not.toBeInTheDocument();
  });
});
