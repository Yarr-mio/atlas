import { DevDocCategory } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import {
  fillMarkdownTemplate,
  markdownH2Titles,
  markdownHeadingOffset,
  missingRequiredSections,
  selectMarkdown,
  templateMarkdown,
} from './markdown.ts';

const { plan: Plan, design: Design } = DevDocCategory.enum;

describe('필수 섹션 누락 판정', () => {
  it('템플릿 그대로면 누락이 없다', () => {
    for (const category of DevDocCategory.options) {
      expect(
        missingRequiredSections(templateMarkdown(category), category),
      ).toEqual([]);
    }
  });

  it('빠진 필수 H2만 순서대로 알린다. 권장 절은 빠져도 괜찮다', () => {
    const markdown = '## 이상적인 결과\n내용\n## 문제\n';
    expect(missingRequiredSections(markdown, Plan)).toEqual([
      '현재 상태',
      '원인',
    ]);
  });

  it('H1 · H3 · 코드 블록 안 제목은 H2로 치지 않는다', () => {
    const markdown = [
      '# 의도',
      '### 배경',
      '```md',
      '## 배경',
      '```',
      '## 의도 ##',
    ].join('\n');
    expect(markdownH2Titles(markdown)).toEqual(['의도']);
    expect(missingRequiredSections(markdown, Design)).toEqual(['배경']);
  });

  it('빈 문서는 필수 절이 모두 누락이다', () => {
    expect(missingRequiredSections('', Design)).toEqual(['의도', '배경']);
  });
});

describe('제목 위치', () => {
  it('아무 수준 제목의 줄 시작을 찾고 코드 안 제목은 건너뛴다', () => {
    const markdown = '앞\n```\n## 배경\n```\n### 배경\n';
    expect(markdownHeadingOffset(markdown, '배경')).toBe(
      markdown.indexOf('### 배경'),
    );
    expect(markdownHeadingOffset(markdown, '없음')).toBeNull();
  });
});

describe('템플릿 채우기', () => {
  it('빈 본문만 채운다', () => {
    const doc = new Y.Doc();
    expect(fillMarkdownTemplate(doc, Plan)).toBe(true);
    expect(selectMarkdown(doc)).toBe(templateMarkdown(Plan));
    expect(fillMarkdownTemplate(doc, Design)).toBe(false);
    expect(selectMarkdown(doc)).toBe(templateMarkdown(Plan));
  });
});
