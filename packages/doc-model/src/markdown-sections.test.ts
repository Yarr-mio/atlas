import { PREAMBLE_SECTION_TITLE as PREAMBLE_TITLE } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { diffMarkdownSections, markdownSections } from './markdown-sections.ts';

const BASE = ['## 의도', '처음 의도', '', '## 결정', '- 하나', ''].join('\n');

describe('바뀐 절 계산(L2, D-12)', () => {
  it('H2마다 절로 나누고 코드 블록 안 ## 은 제목으로 보지 않는다', () => {
    const markdown = [
      '머리말',
      '## 의도',
      '```md',
      '## 코드 안',
      '```',
      '## 결정',
    ].join('\n');
    expect(markdownSections(markdown).map((section) => section.title)).toEqual([
      PREAMBLE_TITLE,
      '의도',
      '결정',
    ]);
  });

  it('비어 있는 머리말은 절로 치지 않는다', () => {
    expect(markdownSections('\n\n## 의도\n')).toHaveLength(1);
  });

  it('절 추가 · 변경 · 삭제를 가른다', () => {
    const next = ['## 의도', '고친 의도', '', '## 제약', '새 절', ''].join(
      '\n',
    );
    expect(diffMarkdownSections(BASE, next)).toEqual([
      { title: '의도', kind: 'updated' },
      { title: '제약', kind: 'added' },
      { title: '결정', kind: 'deleted' },
    ]);
  });

  it('처음 저장(이전 본문 없음)은 모든 절이 추가다', () => {
    expect(diffMarkdownSections('', BASE)).toEqual([
      { title: '의도', kind: 'added' },
      { title: '결정', kind: 'added' },
    ]);
  });

  it('끝 공백만 다르면 바뀐 절이 없다', () => {
    expect(diffMarkdownSections(BASE, `${BASE}\n\n`)).toEqual([]);
  });

  it('제목을 바꾸면 삭제 + 추가다', () => {
    const next = BASE.replace('## 결정', '## 결론');
    expect(diffMarkdownSections(BASE, next)).toEqual([
      { title: '결론', kind: 'added' },
      { title: '결정', kind: 'deleted' },
    ]);
  });

  it('같은 제목이 두 번 있으면 몇 번째인지로 가른다', () => {
    const twice = `${BASE}## 의도\n둘째\n`;
    expect(
      diffMarkdownSections(twice, twice.replace('둘째', '고친 둘째')),
    ).toEqual([{ title: '의도', kind: 'updated' }]);
  });

  it('머리말 변경도 남긴다', () => {
    expect(diffMarkdownSections(BASE, `소개\n${BASE}`)).toEqual([
      { title: PREAMBLE_TITLE, kind: 'added' },
    ]);
  });
});
