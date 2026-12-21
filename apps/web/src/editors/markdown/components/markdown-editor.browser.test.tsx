import { DevDocTemplateCategory } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import * as Y from 'yjs';
import { markdownTextOf, templateMarkdown } from '@polaris/doc-model';
import { MissingSectionsWarning } from '@/editors/markdown';
import { composeHangul } from '@/editors/markdown/testing/cdp-ime';
import {
  type MarkdownClient,
  renderCollabMarkdown,
} from '@/editors/markdown/testing/collab-markdown-page';

const HANGEUL = [
  ['ㅎ', '하', '한'],
  ['ㄱ', '그', '글'],
] as const;
const BASE = 'abc\ndef';
const CARET = 3;
const EXPECTED_LOCAL = 'abc한글\ndef';
const REMOTE_CHAR = 'Z';
/** 조합 단계 → 그 시점 조합 시작 위치. 0 · 1은 첫 음절(3), 2 · 3은 둘째 음절(4) */
const COMPOSITION_START = [3, 3, 4, 4] as const;
/** 원격 변경이 서버를 거쳐 도착하기에 넉넉한 시간 */
const REMOTE_ARRIVAL_MS = 300;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function placeCaret(client: MarkdownClient, at: number) {
  const view = client.view();
  view.focus();
  view.dispatch({ selection: { anchor: at } });
}

describe('Markdown 편집기 동시 편집', () => {
  it('두 클라이언트가 같은 문서를 고치면 화면 · Y.Text가 같은 내용으로 모인다', async () => {
    const { a, b } = await renderCollabMarkdown('첫 줄\n둘째 줄');
    placeCaret(a, 0);
    await userEvent.keyboard('A: ');
    placeCaret(b, b.shown().length);
    await userEvent.keyboard(' (B)');

    await expect.poll(() => a.shown()).toBe('A: 첫 줄\n둘째 줄 (B)');
    await expect.poll(() => b.shown()).toBe(a.shown());
    expect(a.text.toJSON()).toBe(a.shown());
    expect(b.text.toJSON()).toBe(a.shown());
  });

  it('⌘Z는 내 입력만 되돌리고 팀원 입력은 남긴다', async () => {
    const { a, b } = await renderCollabMarkdown('본문');
    placeCaret(b, 0);
    await userEvent.keyboard('팀원 ');
    await expect.poll(() => a.shown()).toBe('팀원 본문');

    placeCaret(a, a.shown().length);
    await userEvent.keyboard(' 내 글');
    await expect.poll(() => b.shown()).toBe('팀원 본문 내 글');
    await userEvent.keyboard('{Meta>}z{/Meta}');

    await expect.poll(() => a.shown()).toBe('팀원 본문');
    await expect.poll(() => b.shown()).toBe('팀원 본문');
    await userEvent.keyboard('{Meta>}{Shift>}z{/Shift}{/Meta}');
    await expect.poll(() => b.shown()).toBe('팀원 본문 내 글');
  });
});

describe('한글 조합 중 원격 반영 보류(D-18)', () => {
  it.each([0, 1, 2, 3])(
    '조합 시작 위치에 원격 삽입이 와도 음절이 중복되지 않는다 · 단계 %i',
    async (step) => {
      const { a, b } = await renderCollabMarkdown(BASE);
      placeCaret(a, CARET);

      await composeHangul(HANGEUL, (current) => {
        if (current === step) {
          b.text.insert(COMPOSITION_START[current]!, REMOTE_CHAR);
        }
      });

      await expect.poll(() => a.shown()).toContain(REMOTE_CHAR);
      await expect.poll(() => b.shown()).toBe(a.shown());
      expect(a.shown().replace(REMOTE_CHAR, '')).toBe(EXPECTED_LOCAL);
      expect(a.text.toJSON()).toBe(a.shown());
    },
  );

  it('조합 중에는 원격 변경을 화면에 반영하지 않고, 조합이 끝나면 반영한다', async () => {
    const { a, b } = await renderCollabMarkdown(BASE);
    placeCaret(a, CARET);

    await composeHangul([['ㅎ', '하', '한']], async (step) => {
      if (step > 0) {
        return;
      }
      b.text.insert(b.text.length, REMOTE_CHAR);
      await wait(REMOTE_ARRIVAL_MS);
      expect(a.shown()).not.toContain(REMOTE_CHAR);
      expect(a.text.toJSON()).not.toContain(REMOTE_CHAR);
    });

    await expect.poll(() => a.shown()).toBe(`abc한\ndef${REMOTE_CHAR}`);
    await expect.poll(() => b.shown()).toBe(a.shown());
  });
});

describe('필수 섹션 누락 경고', () => {
  it('필수 H2가 빠지면 편집기 위에 경고하고, 다시 넣으면 사라진다', async () => {
    const doc = new Y.Doc();
    const text = markdownTextOf(doc);
    text.insert(0, templateMarkdown(DevDocTemplateCategory.enum.plan));
    const screen = await render(
      <MissingSectionsWarning
        doc={doc}
        category={DevDocTemplateCategory.enum.plan}
      />,
    );
    await expect.element(screen.getByRole('status')).not.toBeInTheDocument();

    const heading = '## 원인\n';
    const at = text.toJSON().indexOf(heading);
    text.delete(at, heading.length);
    await expect
      .element(screen.getByRole('status'))
      .toHaveTextContent('⚠ 필수 섹션 누락: 원인');

    text.insert(at, heading);
    await expect.element(screen.getByRole('status')).not.toBeInTheDocument();
  });
});
