import { devDocDate } from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  areaNav,
  DOCS_PATH,
  type Screen,
  stubDevDocs,
} from '@/routes/testing/dev-docs-fixture';
import { topBarCrumbs } from '@/routes/testing/dev-doc-screen-fakes';
import { renderAt } from '@/routes/testing/render-route';
import { captureEvents } from '@/shared/testing/capture-events';
import {
  fakeBranch,
  fakeCommonDocs,
  fakeDoc,
  type FakeDevDocs,
  fakeRepository,
} from '@/shared/testing/fake-dev-docs';
import { type ApiCall, HttpMethod } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';

const FE = fakeRepository('FE', 'org/mio-front');
const BE = fakeRepository('BE', 'org/mio-back');
const FE_LABEL = 'FE · org/mio-front';
const BE_LABEL = 'BE · org/mio-back';
const NO_REPOSITORY = '레포 없음';
const FOLDER_NOTE = '이 브랜치 폴더의 문서가 모두 함께 바뀝니다';
const TAKEN = '이 레포에 같은 브랜치 폴더가 이미 있습니다.';
const DOC = '2026-12-24-테스트';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function storeOf(store: Partial<FakeDevDocs> = {}): FakeDevDocs {
  return {
    common: fakeCommonDocs(),
    repositories: [],
    branches: [],
    ...store,
  };
}

/** 첫 폴더의 첫 문서를 연다 */
async function openFirstDoc(store: FakeDevDocs) {
  const calls = stubDevDocs(store);
  const { screen } = await renderAt(
    `${DOCS_PATH}/${store.branches[0]?.docs[0]?.id ?? ''}`,
  );
  await expect
    .element(screen.getByRole('heading', { level: 1 }))
    .toHaveTextContent(DOC);
  return { screen, calls };
}

const panel = (screen: Screen) =>
  screen.getByRole('tabpanel', { name: '속성' });
const picker = (screen: Screen, label: string) =>
  panel(screen).getByRole('button', { name: `레포 ${label}` });
const option = (screen: Screen, label: string) =>
  screen.getByRole('menuitemradio', { name: label });

const branchSaves = (calls: readonly ApiCall[]) =>
  calls
    .filter(
      ({ method, path }) =>
        method === HttpMethod.Patch && path.includes('/dev-branches/'),
    )
    .map(({ body }) => body);

/** 트리에 보이는 순서: 레포 머리와 폴더 */
function treeOrder(screen: Screen): string[] {
  const text = areaNav(screen).element().textContent ?? '';
  return ['org/mio-front', 'org/mio-back', NO_REPOSITORY, 'feat/login']
    .filter((name) => text.includes(name))
    .sort((a, b) => text.indexOf(a) - text.indexOf(b));
}

describe('속성 패널에서 브랜치 폴더의 레포 바꾸기 (W14-fix8)', () => {
  useViewport({ width: 1280, height: 800 });

  it('레포 없이 문서를 만들고 레포를 더한 뒤 패널에서 고르면, 트리 · 경로가 새 레포로 바뀐다', async () => {
    const events = captureEvents();
    const store = storeOf();
    const calls = stubDevDocs(store);
    const { screen } = await renderAt(`${DOCS_PATH}/new`);
    const dialog = screen.getByRole('dialog', { name: '새 문서' });
    await dialog
      .getByRole('textbox', { name: /브랜치 이름/ })
      .fill('feat/login');
    await dialog.getByRole('textbox', { name: '제목' }).fill('테스트');
    await dialog.getByRole('button', { name: '만들기' }).click();
    await expect
      .element(screen.getByRole('heading', { level: 1 }))
      .toHaveTextContent(`${devDocDate(new Date())}-테스트`);
    await expect.element(panel(screen).getByText(NO_REPOSITORY)).toBeVisible();
    await expect.element(picker(screen, NO_REPOSITORY)).not.toBeInTheDocument();

    store.repositories.push(FE, BE);
    events.changed('project_repository', FE.id);
    await picker(screen, NO_REPOSITORY).click();
    await expect.element(screen.getByText(FOLDER_NOTE)).toBeVisible();
    await expect.element(option(screen, FE_LABEL)).toBeVisible();
    await expect.element(option(screen, NO_REPOSITORY)).not.toBeInTheDocument();
    await option(screen, BE_LABEL).click();

    await expect.element(picker(screen, BE_LABEL)).toBeVisible();
    expect(branchSaves(calls)).toEqual([{ repositoryId: BE.id }]);
    await expect
      .poll(() => treeOrder(screen))
      .toEqual(['org/mio-front', 'org/mio-back', 'feat/login']);
    await expect
      .poll(topBarCrumbs)
      .toEqual(['개발 문서', 'BE', 'feat-login', 'Design']);
  });

  it('지금 레포에 선택 표시가 있고, 다시 고르면 저장하지 않는다', async () => {
    const { screen, calls } = await openFirstDoc(
      storeOf({
        repositories: [FE, BE],
        branches: [
          fakeBranch('feat/login', {
            repository: FE,
            docs: [fakeDoc('design', DOC)],
          }),
        ],
      }),
    );
    await picker(screen, FE_LABEL).click();
    await expect
      .element(option(screen, FE_LABEL))
      .toHaveAttribute('aria-checked', 'true');
    await expect
      .element(option(screen, BE_LABEL))
      .toHaveAttribute('aria-checked', 'false');
    await option(screen, FE_LABEL).click();
    await expect.element(option(screen, FE_LABEL)).not.toBeInTheDocument();
    expect(branchSaves(calls)).toEqual([]);
  });

  it('고른 레포에 같은 이름 폴더가 있으면 이유를 보이고 값은 그대로다', async () => {
    const { screen } = await openFirstDoc(
      storeOf({
        repositories: [FE, BE],
        branches: [
          fakeBranch('feat/login', { docs: [fakeDoc('design', DOC)] }),
          fakeBranch('feat/login', { repository: BE, archived: true }),
        ],
      }),
    );
    await picker(screen, NO_REPOSITORY).click();
    await option(screen, BE_LABEL).click();
    await expect
      .element(panel(screen).getByRole('alert'))
      .toHaveTextContent(TAKEN);
    await expect.element(picker(screen, NO_REPOSITORY)).toBeVisible();

    await picker(screen, NO_REPOSITORY).click();
    await option(screen, FE_LABEL).click();
    await expect.element(picker(screen, FE_LABEL)).toBeVisible();
    await expect
      .element(panel(screen).getByRole('alert'))
      .not.toBeInTheDocument();
  });

  it('레포가 하나뿐이고 이미 그 레포면 글자만 보인다', async () => {
    const store = storeOf({
      repositories: [FE],
      branches: [
        fakeBranch('feat/login', {
          repository: FE,
          docs: [fakeDoc('design', DOC)],
        }),
      ],
    });
    const { screen } = await openFirstDoc(store);
    await expect.element(panel(screen).getByText(FE_LABEL)).toBeVisible();
    await expect.element(picker(screen, FE_LABEL)).not.toBeInTheDocument();
  });

  it('레포가 하나여도 레포 없는 폴더면 그 레포를 고를 수 있다', async () => {
    const { screen } = await openFirstDoc(
      storeOf({
        repositories: [FE],
        branches: [
          fakeBranch('feat/login', { docs: [fakeDoc('design', DOC)] }),
        ],
      }),
    );
    await picker(screen, NO_REPOSITORY).click();
    await option(screen, FE_LABEL).click();
    await expect.element(panel(screen).getByText(FE_LABEL)).toBeVisible();
    await expect.element(picker(screen, FE_LABEL)).not.toBeInTheDocument();
  });

  it('다른 사람이 레포를 바꾸면 새로고침 없이 패널 · 트리 · 경로가 따라 바뀐다', async () => {
    const events = captureEvents();
    const store = storeOf({
      repositories: [FE, BE],
      branches: [
        fakeBranch('feat/login', {
          repository: FE,
          docs: [fakeDoc('design', DOC)],
        }),
      ],
    });
    const { screen } = await openFirstDoc(store);
    await expect.element(picker(screen, FE_LABEL)).toBeVisible();
    const branch = store.branches[0];
    if (branch) {
      branch.repository = { id: BE.id, alias: 'BE', fullName: BE.fullName };
      events.changed('dev_doc', branch.id);
    }
    await expect.element(picker(screen, BE_LABEL)).toBeVisible();
    await expect
      .poll(() => treeOrder(screen))
      .toEqual(['org/mio-front', 'org/mio-back', 'feat/login']);
    await expect.poll(topBarCrumbs).toContain('BE');
  });
});
