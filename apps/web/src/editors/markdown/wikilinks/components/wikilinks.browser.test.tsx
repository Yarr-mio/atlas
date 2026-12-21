import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type { WikilinkSource } from '@/editors/markdown/wikilinks';
import { renderCollabMarkdown } from '@/editors/markdown/testing/collab-markdown-page';

const TARGET = '2026-12-22-대상-분석';
const CREATED = '2026-12-23-새-계획';
/** userEvent.keyboard에서 `[[`는 `[` 한 글자다 */
const OPEN_LINK = '[[[[';

function fakeSource() {
  return {
    names: [TARGET, 'API 명세'],
    open: vi.fn<WikilinkSource['open']>(),
    create: vi.fn<WikilinkSource['create']>(() => Promise.resolve(CREATED)),
  };
}

async function typeAtEnd(
  client: Awaited<ReturnType<typeof renderCollabMarkdown>>['a'],
  keys: string,
) {
  const view = client.view();
  view.focus();
  view.dispatch({ selection: { anchor: view.state.doc.length } });
  await userEvent.keyboard(keys);
}

describe('위키링크(D-5 · I02)', () => {
  it('`[[` 자동완성에서 고르면 [[파일명]] 링크가 된다', async () => {
    const source = fakeSource();
    const { a, b } = await renderCollabMarkdown('본문 ', source);
    await typeAtEnd(a, `${OPEN_LINK}대상`);
    await page.getByRole('option', { name: TARGET }).click();

    await expect.poll(() => a.shown()).toBe(`본문 [[${TARGET}]]`);
    await expect.poll(() => b.shown()).toBe(a.shown());
    const link = a.box.element().querySelector('.cm-md-wikilink');
    expect(link?.classList.contains('cm-md-wikilink-broken')).toBe(false);
  });

  it('없는 이름을 고르면 새 문서를 만들고 링크만 건다(열지 않음)', async () => {
    const source = fakeSource();
    const { a } = await renderCollabMarkdown('', source);
    await typeAtEnd(a, `${OPEN_LINK}새 계획`);
    await page.getByRole('option', { name: '새 문서: 새 계획' }).click();

    await expect.poll(() => a.shown()).toBe(`[[${CREATED}]]`);
    expect(source.create).toHaveBeenCalledWith('새 계획');
    expect(source.open).not.toHaveBeenCalled();
  });

  it('대상이 없는 링크는 끊긴 링크로 보이고, 살아 있는 링크를 누르면 제목과 함께 연다', async () => {
    const source = fakeSource();
    const { a } = await renderCollabMarkdown(
      `[[없는 문서]] 와 [[${TARGET}#배경|배경]]`,
      source,
    );
    const broken = a.box.getByTitle('끊긴 링크');
    await expect.element(broken).toHaveTextContent('[[없는 문서]]');
    await broken.click();
    expect(source.open).not.toHaveBeenCalled();

    await a.box.getByText(`[[${TARGET}#배경|배경]]`).click();
    expect(source.open).toHaveBeenCalledWith(TARGET, '배경');
  });
});
