import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBranch, fakeDoc } from '@/shared/testing/fake-dev-docs';
import { useViewport } from '@/shared/testing/viewport';
import {
  type IssueDetailServer,
  ISSUE_PATH,
  stubIssueDetail,
} from '@/routes/testing/issue-detail-fakes';
import { renderAt } from '@/routes/testing/render-route';

vi.mock('@hocuspocus/provider', async (original) =>
  (await import('@/routes/testing/dev-doc-provider')).fakeDevDocProvider(
    original,
  ),
);

const DOC = fakeDoc('design', '2026-12-22-채팅-설계');
const SAMPLE = [
  '**굵은 글**로 시작한다',
  '',
  '- 첫 항목',
  '- 둘째 항목',
  '',
  '`retry()` 를 부른다',
  '',
  '```ts',
  'const delay = 30;',
  '```',
  '',
  '| 단계 | 간격 |',
  '| --- | --- |',
  '| 1 | 1초 |',
].join('\n');

let server: IssueDetailServer;

beforeEach(() => {
  server = stubIssueDetail();
  server.docs.branches.push(fakeBranch('feat/chat', { docs: [DOC] }));
});

afterEach(() => {
  vi.restoreAllMocks();
});

type Screen = Awaited<ReturnType<typeof renderAt>>['screen'];

const setBody = (bodyMd: string) =>
  Object.assign(server.store.issues[0] ?? {}, { bodyMd });

const preview = (screen: Screen) =>
  screen.getByRole('region', { name: '설명' }).getByRole('document');

const shown = (screen: Screen) => preview(screen).element().textContent;

const styleOf = (selector: string) => {
  const element = document.querySelector(`.markdown-preview ${selector}`);
  return element === null ? null : getComputedStyle(element);
};

describe('이슈 설명 꾸며 보여 주기(E04)', () => {
  useViewport({ width: 1280, height: 800 });

  it('굵게 · 목록 · 코드 · 표가 꾸며져 보이고, 고쳐 저장하면 다시 꾸며 보인다', async () => {
    setBody(SAMPLE);
    const { screen } = await renderAt(ISSUE_PATH);
    await expect.poll(() => shown(screen)).toContain('굵은 글로 시작');
    // 바쁠 때 편집기는 앞부분만 먼저 꾸미고 나머지는 이어서 꾸민다. 맨 끝의 표까지 꾸며진 뒤에 본다
    await expect.poll(() => styleOf('.cm-md-table')).not.toBeNull();
    expect(shown(screen)).not.toMatch(/\*\*|`retry/);
    expect(Number(styleOf('.cm-md-strong')?.fontWeight)).toBe(600);
    expect(document.querySelectorAll('.cm-md-list-mark')).toHaveLength(2);
    for (const code of ['inline-code', 'code-block', 'table']) {
      expect(styleOf(`.cm-md-${code}`)?.fontFamily).toContain('Mono');
    }

    await screen.getByRole('button', { name: '고치기' }).click();
    const input = screen.getByRole('textbox', { name: '설명' });
    await expect.element(input).toHaveValue(SAMPLE);
    await input.fill('이제 *기울인 글*이다');
    await screen.getByRole('button', { name: '저장' }).click();
    await expect.poll(() => shown(screen)).toContain('이제 기울인 글이다');
    expect(styleOf('.cm-md-emphasis')?.fontStyle).toBe('italic');
  });

  it.each([
    ['주소 앞에서', '앞 [글](\nhttps://example.com/a) 뒤'],
    ['제목 앞에서', '앞 [글](https://example.com/a\n"제목") 뒤'],
    ['제목 안에서', '앞 [글](https://example.com/a "제\n목") 뒤'],
    ['인용 안에서', '> 앞 [글](https://example.com/a\n> "제목") 뒤'],
    ['목록 안에서', '- 앞 [글](\n  https://example.com/a) 뒤'],
  ])(
    '링크가 %s 줄을 넘어도 화면이 열리고 주소를 누를 수 있다',
    async (_where, body) => {
      setBody(body);
      const { screen } = await renderAt(ISSUE_PATH);
      await expect
        .element(
          preview(screen).getByRole('link', { name: 'https://example.com/a' }),
        )
        .toHaveAttribute('href', 'https://example.com/a');
      await expect
        .element(screen.getByRole('button', { name: '고치기' }))
        .toBeVisible();
    },
  );

  it('글만 두 줄인 링크는 글을 눌러 연다', async () => {
    setBody('앞 [글\n둘](https://example.com/a) 뒤');
    const { screen } = await renderAt(ISSUE_PATH);
    await expect
      .element(preview(screen).getByRole('link', { name: '둘' }))
      .toHaveAttribute('href', 'https://example.com/a');
    expect(shown(screen)).not.toContain('](');
  });

  it('위키링크를 누르면 그 개발 문서가 열리고, 없는 문서는 끊긴 링크로 보인다', async () => {
    setBody('[[2026-12-22-채팅-설계]] 과 [[없는 문서]]');
    const { screen, router } = await renderAt(ISSUE_PATH);
    await expect.element(screen.getByTitle('끊긴 링크')).toBeVisible();
    await expect
      .element(screen.getByTitle('끊긴 링크'))
      .toHaveTextContent('[[없는 문서]]');
    await preview(screen).getByText('[[2026-12-22-채팅-설계]]').click();
    await expect
      .poll(() => router.state.location.pathname)
      .toBe(`/w/polaris/p/ATLAS/docs/${DOC.id}`);
  });

  it('주소는 http · https만 새 탭 링크가 되고, 다른 주소는 글자로 남는다', async () => {
    setBody(
      [
        '[명세](https://example.com/spec) http://example.com/raw',
        '[위험](javascript:alert(1)) [파일](file:///etc/hosts) [메일](mailto:a@b.c)',
      ].join('\n'),
    );
    const { screen } = await renderAt(ISSUE_PATH);
    const spec = preview(screen).getByRole('link', { name: '명세' });
    await expect
      .element(spec)
      .toHaveAttribute('href', 'https://example.com/spec');
    await expect.element(spec).toHaveAttribute('target', '_blank');
    const hrefs = [...document.querySelectorAll('.markdown-preview a')].map(
      (link) => link.getAttribute('href'),
    );
    expect(hrefs).toEqual([
      'https://example.com/spec',
      'http://example.com/raw',
    ]);
    await expect.poll(() => shown(screen)).toContain('javascript:alert');
  });
});
