import { PRD_SCOPE_SUBHEADINGS, type PrdNode } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { readableBlocks, readablePrdBody } from './block-readable.ts';
import {
  prdBodyJson,
  prdSectionBody,
  seedPrd,
  selectPrdSections,
} from './prd.ts';

const text = (value: string): PrdNode => ({ type: 'text', text: value });
const paragraph = (value: string): PrdNode => ({
  type: 'paragraph',
  content: value === '' ? [] : [text(value)],
});
const item = (...content: PrdNode[]): PrdNode => ({
  type: 'list_item',
  content,
});

describe('본문 → 사람이 읽는 글', () => {
  it('줄바꿈과 글머리 · 번호 목록을 지키고 안쪽 목록은 들여 쓴다', () => {
    expect(
      readableBlocks([
        { type: 'heading', attrs: { level: 2 }, content: [text('목표')] },
        paragraph('첫 줄'),
        paragraph(''),
        {
          type: 'bullet_list',
          content: [
            item(paragraph('하나'), {
              type: 'ordered_list',
              attrs: { order: 3 },
              content: [item(paragraph('셋')), item(paragraph('넷'))],
            }),
            item(paragraph('둘')),
          ],
        },
      ]),
    ).toBe('목표\n첫 줄\n\n• 하나\n  3. 셋\n  4. 넷\n• 둘');
  });

  it('표는 행마다 한 줄로, 이미지와 구분선은 표시로 바꾼다', () => {
    const cell = (value: string): PrdNode => ({
      type: 'table_cell',
      content: [paragraph(value)],
    });
    expect(
      readableBlocks([
        {
          type: 'table',
          content: [
            { type: 'table_row', content: [cell('이름'), cell('값')] },
            { type: 'table_row', content: [cell('a'), cell('')] },
          ],
        },
        { type: 'horizontal_rule', content: [] },
        {
          type: 'image',
          attrs: { assetId: '3f0a4c4e-58f7-4d5b-9b1e-0c5f0f2b7a11' },
        },
      ]),
    ).toBe('이름 | 값\na | \n---\n[이미지]');
  });

  it('빈 문단 · 공백 · 빈 목록만 있으면 null, 이미지만 있어도 내용이 있다', () => {
    expect(readableBlocks([])).toBeNull();
    expect(
      readableBlocks([
        paragraph(''),
        paragraph('  '),
        { type: 'bullet_list', content: [item(paragraph(''))] },
      ]),
    ).toBeNull();
    expect(
      readableBlocks([
        {
          type: 'image',
          attrs: { assetId: '3f0a4c4e-58f7-4d5b-9b1e-0c5f0f2b7a11' },
        },
      ]),
    ).toBe('[이미지]');
  });
});

describe('PRD 절이 비었는지', () => {
  it('새 PRD의 절은 범위 절의 처음 소제목까지 모두 빈 절이다', () => {
    const doc = new Y.Doc();
    seedPrd(doc, {});
    const bodies = selectPrdSections(doc).map(({ id }) =>
      prdBodyJson(prdSectionBody(doc, id)!),
    );
    expect(bodies.some((body) => body.length > 0)).toBe(true);
    expect(bodies.map(readablePrdBody)).toEqual(bodies.map(() => null));
  });

  it('처음 소제목 아래에 글을 쓰면 소제목까지 함께 보인다', () => {
    const heading = (title: string): PrdNode => ({
      type: 'heading',
      attrs: { level: 4 },
      content: [text(title)],
    });
    const [inScope, outOfScope] = PRD_SCOPE_SUBHEADINGS;
    expect(
      readablePrdBody([
        heading(inScope),
        paragraph('로그인'),
        heading(outOfScope),
        paragraph(''),
      ]),
    ).toBe(`${inScope}\n로그인\n${outOfScope}`);
  });

  it('사용자가 넣은 다른 제목은 내용으로 본다', () => {
    expect(
      readablePrdBody([
        { type: 'heading', attrs: { level: 4 }, content: [text('배경')] },
      ]),
    ).toBe('배경');
  });
});
