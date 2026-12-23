import { DEFAULT_DEV_DOC_FILTER } from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  fakeBranch,
  fakeDoc,
  fakeRepository,
} from '@/shared/testing/fake-dev-docs';
import { HttpMethod } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';
import {
  areaNav,
  DOCS_PATH,
  openFilters,
  reload,
  stubDevDocs,
  twoFolders,
} from '@/routes/testing/dev-docs-fixture';
import { renderAt } from '@/routes/testing/render-route';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('개발 문서 트리 필터(D04 · D8)', () => {
  useViewport({ width: 1280, height: 800 });

  it('공통 문서 묶음: 내 담당이면 내가 담당인 문서만, 상태 필터는 자유 문서에만', async () => {
    stubDevDocs(twoFolders());
    const { screen } = await renderAt(DOCS_PATH);
    const common = areaNav(screen).getByRole('region', { name: '공통 문서' });
    await expect
      .element(common.getByRole('link', { name: '2026-12-21-남-메모' }))
      .toBeVisible();

    const filters = await openFilters(screen, '전체');
    await filters.getByRole('radio', { name: '내 담당' }).click();
    await expect
      .element(common.getByRole('link', { name: '2026-12-21-남-메모' }))
      .not.toBeInTheDocument();
    await expect
      .element(common.getByRole('link', { name: 'API 명세' }))
      .not.toBeInTheDocument();
    expect(
      common
        .getByRole('list')
        .getByRole('link')
        .elements()
        .map((link) => link.textContent),
    ).toEqual(['2026-12-20-내-메모']);
  });

  it('내 담당이면 내 폴더만 보이고 새로 열어도 유지된다', async () => {
    const store = twoFolders();
    const calls = stubDevDocs(store);
    const { screen } = await renderAt(DOCS_PATH);
    const nav = areaNav(screen);
    await expect.element(nav.getByText('feat/other')).toBeVisible();

    const filters = await openFilters(screen, '전체');
    await filters.getByRole('radio', { name: '내 담당' }).click();
    await expect.element(nav.getByText('feat/other')).not.toBeInTheDocument();
    await expect.element(nav.getByText('feat/mine')).toBeVisible();
    await vi.waitFor(() => expect(store.filter?.mine).toBe(true));
    expect(
      calls.some(
        (call) =>
          call.method === HttpMethod.Patch &&
          call.path.endsWith('/dev-doc-filter'),
      ),
    ).toBe(true);

    await reload(screen);
    const navAgain = areaNav(screen);
    await expect.element(navAgain.getByText('feat/mine')).toBeVisible();
    await expect
      .element(navAgain.getByRole('button', { name: '내 담당' }))
      .toBeVisible();
    await expect
      .element(navAgain.getByText('feat/other'))
      .not.toBeInTheDocument();
  });

  it('상태를 여러 개 고르면 그중 하나에 맞는 문서만, 모두 풀면 전체', async () => {
    const store = twoFolders();
    store.branches[1]?.docs.push(
      fakeDoc('plan', '2026-12-22-진행', { status: 'in_progress' }),
    );
    stubDevDocs(store);
    const { screen } = await renderAt(DOCS_PATH);
    const nav = areaNav(screen);
    await expect.element(nav.getByText('2026-12-22-진행')).toBeVisible();

    const filters = await openFilters(screen, '상태');
    await filters.getByRole('checkbox', { name: '완료' }).click();
    await filters.getByRole('checkbox', { name: '진행 중' }).click();
    await expect.element(nav.getByText('2026-12-21-정리')).toBeVisible();
    await expect.element(nav.getByText('2026-12-22-진행')).toBeVisible();
    await expect
      .element(nav.getByText('2026-12-20-계획'))
      .not.toBeInTheDocument();
    await expect
      .element(nav.getByText('2026-12-19-분석'))
      .not.toBeInTheDocument();
    await vi.waitFor(() =>
      expect(store.filter?.statuses).toEqual(['done', 'in_progress']),
    );

    await filters.getByRole('checkbox', { name: '완료' }).click();
    await filters.getByRole('checkbox', { name: '진행 중' }).click();
    await expect.element(nav.getByText('2026-12-20-계획')).toBeVisible();
  });

  it('레포가 1개면 레포 칩이 없고, 2개면 레포를 여러 개 고른다', async () => {
    const store = twoFolders();
    stubDevDocs(store);
    const { screen } = await renderAt(DOCS_PATH);
    await expect.element(areaNav(screen).getByText('feat/mine')).toBeVisible();
    await expect
      .element(areaNav(screen).getByRole('button', { name: '레포' }))
      .not.toBeInTheDocument();
    const [fe] = store.repositories;
    const [mine] = store.branches;
    if (mine && fe) {
      mine.repository = fe;
    }
    store.repositories.push(fakeRepository('BE', 'org/atlas-api'));
    await reload(screen);
    const filters = await openFilters(screen, '레포');
    await filters.getByRole('checkbox', { name: 'BE · org/atlas-api' }).click();
    await expect
      .element(areaNav(screen).getByText('feat/mine'))
      .not.toBeInTheDocument();
    await filters.getByRole('checkbox', { name: 'FE · org/atlas-web' }).click();
    await expect.element(areaNav(screen).getByText('feat/mine')).toBeVisible();
  });

  it('팝오버 체크박스는 키보드(Tab · Space)로 고른다', async () => {
    stubDevDocs(twoFolders());
    const { screen } = await renderAt(DOCS_PATH);
    const filters = await openFilters(screen, '상태');
    const done = filters.getByRole('checkbox', { name: '완료' });
    (
      filters
        .getByRole('checkbox', { name: '진행 중' })
        .element() as HTMLElement
    ).focus();
    await userEvent.keyboard('{Tab}');
    await expect.element(done).toHaveFocus();
    await userEvent.keyboard(' ');
    await expect.element(done).toBeChecked();
    await expect
      .element(areaNav(screen).getByText('2026-12-20-계획'))
      .not.toBeInTheDocument();
  });

  it('다른 탭에서 바꾼 필터 · 접은 폴더를 덮지 않고, 저장한 뒤 화면에도 보인다', async () => {
    const store = twoFolders();
    stubDevDocs(store);
    const { screen } = await renderAt(DOCS_PATH);
    const folder = (name: string) =>
      areaNav(screen).getByRole('button', { name, exact: true });
    await expect
      .element(folder('feat/mine'))
      .toHaveAttribute('aria-expanded', 'true');
    const [mine, other] = store.branches.map(({ id }) => id);
    store.filter = {
      ...DEFAULT_DEV_DOC_FILTER,
      statuses: ['todo'],
      collapsedBranchIds: [other ?? ''],
    };

    await folder('feat/mine').click();
    await expect
      .poll(() => store.filter?.collapsedBranchIds)
      .toEqual([other, mine]);
    expect(store.filter.statuses).toEqual(['todo']);
    await expect
      .element(folder('feat/other'))
      .toHaveAttribute('aria-expanded', 'false');

    const filters = await openFilters(screen, '상태');
    await filters.getByRole('checkbox', { name: '완료' }).click();
    await expect.poll(() => store.filter?.statuses).toEqual(['todo', 'done']);
    expect(store.filter.collapsedBranchIds).toEqual([other, mine]);
  });

  it('보관 폴더는 "보관된 폴더 보기"를 켤 때만 보인다', async () => {
    const store = twoFolders();
    store.branches.push(fakeBranch('old/done', { archived: true }));
    stubDevDocs(store);
    const { screen } = await renderAt(DOCS_PATH);
    const nav = areaNav(screen);
    await expect.element(nav.getByText('feat/mine')).toBeVisible();
    await expect.element(nav.getByText('old/done')).not.toBeInTheDocument();
    const filters = await openFilters(screen, '전체');
    await filters.getByRole('checkbox', { name: '보관된 폴더 보기' }).click();
    await expect.element(nav.getByText('old/done')).toBeVisible();
  });
});

describe('속성 패널(D01)', () => {
  useViewport({ width: 1280, height: 800 });

  it('상태를 고르면 저장하고 패널에 보인다', async () => {
    const store = twoFolders();
    const calls = stubDevDocs(store);
    const doc = store.branches[0]?.docs[0];
    const { screen } = await renderAt(`${DOCS_PATH}/${doc?.id ?? ''}`);
    const panel = screen.getByRole('tabpanel', { name: '속성' });
    await expect.element(panel.getByText('feat/mine')).toBeVisible();

    const group = (name: string) => panel.getByRole('region', { name });
    await expect.element(group('시스템 속성')).toBeVisible();
    await expect
      .element(group('연결').getByText('브랜치 폴더 담당'))
      .toBeVisible();
    await group('자유 속성').getByRole('button', { name: /^상태/ }).click();
    await screen.getByRole('menuitemradio', { name: '진행 중' }).click();
    await expect
      .element(panel.getByRole('button', { name: '상태 진행 중' }))
      .toBeVisible();
    expect(
      calls.find(
        (call) =>
          call.method === HttpMethod.Patch && call.path.endsWith('/properties'),
      )?.body,
    ).toEqual({ status: 'in_progress' });
  });
});
