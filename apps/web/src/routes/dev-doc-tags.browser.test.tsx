import { afterEach, describe, expect, it, vi } from 'vitest';
import { cdp, userEvent } from 'vitest/browser';
import { composeHangul } from '@/editors/markdown/testing/cdp-ime';
import {
  DOCS_PATH,
  type Screen,
  stubDevDocs,
  twoFolders,
} from '@/routes/testing/dev-docs-fixture';
import { renderAt } from '@/routes/testing/render-route';
import { type ApiCall, HttpMethod } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';

afterEach(() => {
  vi.restoreAllMocks();
});

const TAG_LABEL = '태그 추가';

/** 첫 문서를 열고 태그 입력 칸을 연다 */
async function openTagInput(tags: string[] = []) {
  const store = twoFolders();
  const docId = store.branches[0]?.docs[0]?.id ?? '';
  store.tags = { [docId]: tags };
  const calls = stubDevDocs(store);
  const { screen } = await renderAt(`${DOCS_PATH}/${docId}`);
  await screen.getByRole('button', { name: TAG_LABEL }).click();
  const input = screen.getByRole('textbox', { name: TAG_LABEL });
  await expect.element(input).toHaveFocus();
  return { screen, input, calls, saved: () => store.tags?.[docId] };
}

function savedTags(calls: readonly ApiCall[]): unknown[] {
  return calls
    .filter(
      ({ method, path }) =>
        method === HttpMethod.Patch && path.endsWith('/properties'),
    )
    .map(({ body }) => body);
}

const removeButton = (screen: Screen, tag: string) =>
  screen.getByRole('button', { name: `태그 ${tag} 빼기` });

describe('속성 패널 태그 칸 (W12-fix4)', () => {
  useViewport({ width: 1280, height: 800 });

  it('치다 다른 곳을 누르면 친 글을 태그로 한 번 저장한다', async () => {
    const { screen, input, calls } = await openTagInput(['api']);
    await userEvent.type(input, 'erd');
    await screen.getByRole('heading', { level: 1 }).click();

    await expect.element(removeButton(screen, 'erd')).toBeVisible();
    await expect.element(input).not.toBeInTheDocument();
    expect(savedTags(calls)).toEqual([{ tags: ['api', 'erd'] }]);
  });

  it('한글을 조합하다 다른 곳을 눌러도 글자가 잘리거나 두 번 저장되지 않는다', async () => {
    const { screen, input, calls } = await openTagInput();
    await composeHangul([['ㅎ', '하', '한']]);
    for (const text of ['ㄱ', '그', '글']) {
      await cdp().send('Input.imeSetComposition', {
        text,
        selectionStart: text.length,
        selectionEnd: text.length,
      });
    }
    await expect.element(input).toHaveValue('한글');
    await screen.getByRole('heading', { level: 1 }).click();

    await expect.element(removeButton(screen, '한글')).toBeVisible();
    expect(savedTags(calls)).toEqual([{ tags: ['한글'] }]);
  });

  it('Enter로 더한 뒤 다른 곳을 눌러도 다시 저장하지 않는다', async () => {
    const { screen, input, calls } = await openTagInput();
    await userEvent.type(input, 'erd{Enter}');
    await expect.element(removeButton(screen, 'erd')).toBeVisible();
    await screen.getByRole('heading', { level: 1 }).click();
    await expect.element(input).not.toBeInTheDocument();
    expect(savedTags(calls)).toEqual([{ tags: ['erd'] }]);
  });

  it('Esc는 친 글을 버린다', async () => {
    const { screen, input, calls } = await openTagInput(['api']);
    await userEvent.type(input, 'erd{Escape}');
    await expect.element(input).not.toBeInTheDocument();
    await screen.getByRole('heading', { level: 1 }).click();
    await expect.element(removeButton(screen, 'api')).toBeVisible();
    expect(removeButton(screen, 'erd').query()).toBeNull();
    expect(savedTags(calls)).toEqual([]);
  });

  it('치다 다른 태그의 빼기를 누르면 친 태그는 남고 누른 태그만 빠진다', async () => {
    const { screen, input, saved } = await openTagInput(['api', 'web']);
    await userEvent.type(input, 'erd');
    await removeButton(screen, 'api').click();
    await expect.poll(saved).toEqual(['web', 'erd']);
    await expect.element(removeButton(screen, 'erd')).toBeVisible();
    await expect.element(removeButton(screen, 'api')).not.toBeInTheDocument();
  });
});
