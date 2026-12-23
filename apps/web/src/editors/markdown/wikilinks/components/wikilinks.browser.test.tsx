import { selectedCompletion } from '@codemirror/autocomplete';
import { describe, expect, it, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import type { WikilinkSource } from '@/editors/markdown/wikilinks';
import { renderCollabMarkdown } from '@/editors/markdown/testing/collab-markdown-page';

const TARGET = '2026-12-22-대상-분석';
const TARGET_PATH = 'feat-21-chat-api / Design';
const SELF = '2026-12-22-대상-계획';
const CREATED = '2026-12-23-새-계획';
/** userEvent.keyboard에서 `[[`는 `[` 한 글자다 */
const OPEN_LINK = '[[[[';
const ENTER = 'Enter';
const ENTER_CODE = 13;
/** 자동완성이 다시 열린 뒤 키를 받기까지 기다리는 시간(CodeMirror interactionDelay보다 길게) */
const SETTLE_MS = 200;

function fakeSource() {
  return {
    targets: [
      { name: TARGET, path: TARGET_PATH },
      { name: SELF, path: TARGET_PATH },
      { name: 'API 명세', path: '공통' },
    ],
    current: SELF,
    open: vi.fn<WikilinkSource['open']>(),
    create: vi.fn<NonNullable<WikilinkSource['create']>>(() =>
      Promise.resolve(CREATED),
    ),
  };
}

type Client = Awaited<ReturnType<typeof renderCollabMarkdown>>['a'];

async function typeAtEnd(client: Client, keys: string) {
  const view = client.view();
  view.focus();
  view.dispatch({ selection: { anchor: view.state.doc.length } });
  await userEvent.keyboard(keys);
}

/** 마지막 글자까지 반영한 후보가 떠 Enter를 받을 수 있을 때까지 기다린다. 앞 글자의 후보가 남아 있는 동안은 Enter가 줄바꿈이 된다 */
async function completionReady(client: Client, label: string) {
  await expect
    .poll(() => selectedCompletion(client.view().state)?.label)
    .toBe(label);
  await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
}

describe('위키링크(D-5 · I02)', () => {
  it('`[[` 자동완성: "문서 연결" 머리 · 경로가 보이고 지금 문서는 없으며, 고르면 [[파일명]] 링크가 된다', async () => {
    const source = fakeSource();
    const { a, b } = await renderCollabMarkdown('본문 ', source);
    await typeAtEnd(a, `${OPEN_LINK}대상`);

    const listbox = page.getByRole('listbox');
    await expect.element(listbox.getByText('문서 연결')).toBeVisible();
    const rows = () =>
      [...listbox.element().querySelectorAll('[role="option"]')].map(
        (row) => row.textContent,
      );
    await expect
      .poll(rows)
      .toEqual([`${TARGET}${TARGET_PATH}`, '새 문서 "대상" 만들기']);
    const option = listbox.getByText(TARGET);
    await option.click();
    await expect.poll(() => a.shown()).toBe(`본문 [[${TARGET}]]`);
    await expect.poll(() => b.shown()).toBe(a.shown());
    const link = a.box.element().querySelector('.cm-md-wikilink');
    expect(link?.classList.contains('cm-md-wikilink-broken')).toBe(false);
  });

  it('없는 이름을 고르면 새 문서를 만들고 링크만 건다(열지 않음)', async () => {
    const source = fakeSource();
    const { a } = await renderCollabMarkdown('', source);
    await typeAtEnd(a, `${OPEN_LINK}새 계획`);
    await page
      .getByRole('option', { name: '새 문서 "새 계획" 만들기' })
      .click();

    await expect.poll(() => a.shown()).toBe(`[[${CREATED}]]`);
    expect(source.create).toHaveBeenCalledWith('새 계획');
    expect(source.open).not.toHaveBeenCalled();
  });

  it('한글 조합 중 Enter는 입력기 몫이라 후보를 고르지 않는다', async () => {
    const source = fakeSource();
    const { a } = await renderCollabMarkdown('', source);
    await typeAtEnd(a, `${OPEN_LINK}대상`);
    await expect.element(page.getByRole('listbox')).toBeVisible();

    await cdp().send('Input.imeSetComposition', {
      text: 'ㄱ',
      selectionStart: 1,
      selectionEnd: 1,
    });
    expect(a.view().composing).toBe(true);
    await expect
      .element(page.getByRole('option', { name: '새 문서 "대상ㄱ" 만들기' }))
      .toBeVisible();
    await completionReady(a, '대상ㄱ');
    a.view().contentDOM.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: ENTER,
        keyCode: ENTER_CODE,
        isComposing: true,
        bubbles: true,
        cancelable: true,
      }),
    );
    await cdp().send('Input.insertText', { text: '기' });

    await expect.poll(() => a.shown()).toBe('[[대상기');
    expect(source.create).not.toHaveBeenCalled();

    await completionReady(a, '대상기');
    await userEvent.keyboard('{Enter}');
    await expect.poll(() => a.shown()).toContain(']]');
  });

  it('조합이 막 시작된 순간(글자가 바뀌기 전)의 Enter도 후보를 고르지 않는다', async () => {
    const source = fakeSource();
    const { a } = await renderCollabMarkdown('', source);
    await typeAtEnd(a, `${OPEN_LINK}대상`);
    await expect
      .element(page.getByRole('option', { name: '새 문서 "대상" 만들기' }))
      .toBeVisible();
    await completionReady(a, TARGET);

    const content = a.view().contentDOM;
    content.dispatchEvent(
      new CompositionEvent('compositionstart', { bubbles: true }),
    );
    expect(a.view().compositionStarted).toBe(true);
    content.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: ENTER,
        keyCode: ENTER_CODE,
        isComposing: true,
        bubbles: true,
        cancelable: true,
      }),
    );
    content.dispatchEvent(
      new CompositionEvent('compositionend', { bubbles: true }),
    );

    await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
    expect(a.shown()).not.toContain(']]');
    expect(source.create).not.toHaveBeenCalled();
  });

  it('본문은 본문 글꼴이고 인라인 코드 · 코드 블록만 고정폭이다(D3)', async () => {
    const { a } = await renderCollabMarkdown(
      '본문 `코드`\n\n```\nblock\n```',
      fakeSource(),
    );
    const content = a.box.element();
    const fontOf = (selector: string) =>
      getComputedStyle(content.querySelector(selector)!).fontFamily;
    const mono = getComputedStyle(document.documentElement)
      .getPropertyValue('--font-mono')
      .split(',')[0]!
      .replace(/['"]/g, '')
      .trim();
    await expect
      .poll(() => content.querySelector('.cm-md-code-block'))
      .not.toBeNull();

    expect(fontOf('.cm-line')).toContain('Noto Sans KR');
    expect(fontOf('.cm-line')).not.toContain(mono);
    expect(fontOf('.cm-md-inline-code')).toContain(mono);
    expect(fontOf('.cm-md-code-block')).toContain(mono);
  });

  it('대상이 없는 링크는 끊긴 링크로 보이고, 살아 있는 링크를 누르면 제목과 함께 연다', async () => {
    const source = fakeSource();
    const { a } = await renderCollabMarkdown(
      `[[없는 문서]] 와 [[${TARGET}#배경|배경]] [[${SELF}]]`,
      source,
    );
    const broken = a.box.getByTitle('끊긴 링크');
    await expect.element(broken).toHaveTextContent('[[없는 문서]]');
    await broken.click();
    expect(source.open).not.toHaveBeenCalled();

    await a.box.getByText(`[[${TARGET}#배경|배경]]`).click();
    expect(source.open).toHaveBeenCalledWith(TARGET, '배경');
  });

  it('고정 문서에 없는 항목의 링크만 끊긴 링크로 보인다. 다른 문서의 제목과 아직 못 불러온 항목은 그대로다', async () => {
    const source = fakeSource();
    const { a } = await renderCollabMarkdown(
      `[[API 명세#POST /saves]] [[API 명세#POST /gone]] [[ERD#user]] [[${TARGET}#없는 제목]]`,
      {
        ...source,
        targets: [
          { name: TARGET, path: TARGET_PATH },
          { name: 'API 명세', path: '공통', items: new Set(['POST /saves']) },
          { name: 'ERD', path: '공통' },
        ],
      },
    );
    const broken = a.box.getByTitle('끊긴 링크');
    await expect.element(broken).toHaveTextContent('[[API 명세#POST /gone]]');
    expect(broken.all()).toHaveLength(1);
  });
});
