import { DEFAULT_DEV_DOC_FILTER } from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { useViewport } from '@/shared/testing/viewport';
import {
  areaNav,
  DOCS_PATH,
  reload,
  stubDevDocs,
  twoFolders,
} from '@/routes/testing/dev-docs-fixture';
import { renderAt } from '@/routes/testing/render-route';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('브랜치 폴더 접기(D9)', () => {
  useViewport({ width: 1280, height: 800 });

  it('접은 폴더는 새로 열어도 접혀 있고, 열린 문서의 폴더는 펼쳐 보인다', async () => {
    const store = twoFolders();
    stubDevDocs(store);
    const { screen } = await renderAt(DOCS_PATH);
    const folder = (name: string) =>
      areaNav(screen).getByRole('button', { name, exact: true });
    await expect
      .element(folder('feat/mine'))
      .toHaveAttribute('aria-expanded', 'true');
    await folder('feat/mine').click();
    await folder('feat/other').click();
    await expect
      .element(areaNav(screen).getByText('2026-12-20-계획'))
      .not.toBeInTheDocument();
    await vi.waitFor(() =>
      expect(store.filter?.collapsedBranchIds).toHaveLength(2),
    );

    await reload(screen);
    await expect
      .element(folder('feat/other'))
      .toHaveAttribute('aria-expanded', 'false');
    await expect
      .element(areaNav(screen).getByText('2026-12-19-분석'))
      .not.toBeInTheDocument();

    const doc = store.branches[0]?.docs[0];
    await reload(screen, `${DOCS_PATH}/${doc?.id ?? ''}`);
    await expect
      .element(folder('feat/mine'))
      .toHaveAttribute('aria-expanded', 'true');
    await expect
      .element(areaNav(screen).getByRole('link', { name: /2026-12-20-계획/ }))
      .toBeVisible();
    await expect
      .element(folder('feat/other'))
      .toHaveAttribute('aria-expanded', 'false');
  });

  it('카테고리도 접고, 새로 열어도 접혀 있다', async () => {
    const store = twoFolders();
    stubDevDocs(store);
    const { screen } = await renderAt(DOCS_PATH);
    const plan = () => areaNav(screen).getByRole('button', { name: /^Plan/ });
    await expect.element(plan()).toHaveAttribute('aria-expanded', 'true');
    await plan().click();
    await expect
      .element(areaNav(screen).getByText('2026-12-20-계획'))
      .not.toBeInTheDocument();
    await expect
      .element(areaNav(screen).getByText('2026-12-21-정리'))
      .toBeVisible();
    await vi.waitFor(() =>
      expect(store.filter?.collapsedCategories).toEqual([
        { branchId: store.branches[0]?.id, category: 'plan' },
      ]),
    );

    await reload(screen);
    await expect.element(plan()).toHaveAttribute('aria-expanded', 'false');
    await expect
      .element(areaNav(screen).getByText('2026-12-20-계획'))
      .not.toBeInTheDocument();
  });

  it('문서 줄에는 사람용 · AI용 표시(●○)가 없다', async () => {
    stubDevDocs(twoFolders());
    const { screen } = await renderAt(DOCS_PATH);
    const row = areaNav(screen).getByRole('link', { name: '2026-12-20-계획' });
    await expect.element(row).toBeVisible();
    expect(row.element().textContent).toBe('2026-12-20-계획');
  });

  it('폴더 메뉴(⋯)는 키보드 포커스로 보이고 Enter로 열린다', async () => {
    stubDevDocs(twoFolders());
    const { screen } = await renderAt(DOCS_PATH);
    const folder = areaNav(screen).getByRole('button', {
      name: 'feat/mine',
      exact: true,
    });
    await expect.element(folder).toBeVisible();
    (folder.element() as HTMLElement).focus();
    await userEvent.keyboard('{Tab}');
    const menuButton = areaNav(screen).getByRole('button', {
      name: 'feat/mine 폴더 메뉴',
    });
    await expect.element(menuButton).toHaveFocus();
    expect(
      getComputedStyle(menuButton.element().parentElement as Element).opacity,
    ).toBe('1');
    await userEvent.keyboard('{Enter}');
    await expect
      .element(screen.getByRole('menu', { name: 'feat/mine 폴더 메뉴' }))
      .toBeVisible();
  });

  it('주소로 고른 브랜치 폴더는 접어 뒀어도 펼치고 고른 표시를 한다', async () => {
    const store = twoFolders();
    const chosen = store.branches[1];
    store.filter = {
      ...DEFAULT_DEV_DOC_FILTER,
      mine: true,
      collapsedBranchIds: [chosen?.id ?? ''],
    };
    stubDevDocs(store);
    const { screen } = await renderAt(
      `${DOCS_PATH}?branchId=${chosen?.id ?? ''}`,
    );
    const folder = areaNav(screen).getByRole('button', {
      name: 'feat/other',
      exact: true,
    });
    await expect.element(folder).toHaveAttribute('aria-expanded', 'true');
    await expect.element(folder).toHaveAttribute('aria-current', 'true');
    await expect
      .element(areaNav(screen).getByText('2026-12-19-분석'))
      .toBeVisible();
  });
});
