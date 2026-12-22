import { afterEach, describe, expect, it, vi } from 'vitest';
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
});
