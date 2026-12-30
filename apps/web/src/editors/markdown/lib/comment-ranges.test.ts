import { EditorState } from '@codemirror/state';
import { describe, expect, it } from 'vitest';
import { headingAbove } from '@/editors/markdown/lib/comment-ranges';

const NBSP = '\u00a0';

/** 글의 마지막 줄에서 찾은 제목 */
const headingOf = (doc: string) =>
  headingAbove(EditorState.create({ doc }), doc.length);

describe('headingAbove', () => {
  it.each([
    ['가장 가까운 H2', '## 앞\n글\n## 뒤 ##\n글', '뒤'],
    ['고른 줄이 제목이면 그 제목', '## 앞\n## 뒤', '뒤'],
    ['H1 · H3은 세지 않는다', '## 앞\n# 하나\n### 셋\n글', '앞'],
    ['## 뒤가 NBSP면 제목이 아니다', `## 앞\n##${NBSP}뒤\n글`, '앞'],
    ['위에 H2가 없으면 null', '# 하나\n글', null],
  ])('%s', (_, doc, expected) => {
    expect(headingOf(doc)).toBe(expected);
  });
});
