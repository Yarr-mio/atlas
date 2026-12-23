import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { markdownTextOf, selectMarkdown } from './markdown.ts';
import {
  parseWikilinks,
  renameWikilinkItems,
  renameWikilinks,
  wikilinkRenameEdits,
} from './wikilinks.ts';

describe('위키링크 파싱(D-5)', () => {
  it('세 형식과 제목+표시 형식을 읽는다', () => {
    const links = parseWikilinks(
      '[[2026-12-22-계획]] · [[2026-12-22-계획|계획 문서]] · [[API 명세#POST /saves]] · [[분석#배경|왜]]',
    );
    expect(
      links.map(({ target, heading, alias }) => ({ target, heading, alias })),
    ).toEqual([
      { target: '2026-12-22-계획', heading: null, alias: null },
      { target: '2026-12-22-계획', heading: null, alias: '계획 문서' },
      { target: 'API 명세', heading: 'POST /saves', alias: null },
      { target: '분석', heading: '배경', alias: '왜' },
    ]);
  });

  it('위치는 원문 그대로이고 코드 · HTML 주석 안 링크와 빈 대상은 건너뛴다', () => {
    const markdown =
      '앞 [[a]] `[[b]]`\n```\n[[c]]\n```\n<!-- [[링크]]\n[[e]] -->\n[[ ]] [[d|x]]';
    const links = parseWikilinks(markdown);
    expect(links.map((link) => link.target)).toEqual(['a', 'd']);
    expect(markdown.slice(links[0]!.from, links[0]!.to)).toBe('[[a]]');
    expect(markdown.slice(links[1]!.targetFrom, links[1]!.targetFrom + 1)).toBe(
      'd',
    );
  });
});

describe('이름 변경 치환', () => {
  it('대상 파일명만 바꾸고 제목 · 표시와 다른 링크는 남긴다', () => {
    const markdown =
      '[[옛 이름]] [[옛 이름#배경|왜]] [[옛 이름 2]] `[[옛 이름]]`';
    const edits = wikilinkRenameEdits(markdown, '옛 이름', '새 이름');
    expect(edits).toHaveLength(2);

    const doc = new Y.Doc();
    markdownTextOf(doc).insert(0, markdown);
    expect(renameWikilinks(doc, '옛 이름', '새 이름')).toBe(2);
    expect(selectMarkdown(doc)).toBe(
      '[[새 이름]] [[새 이름#배경|왜]] [[옛 이름 2]] `[[옛 이름]]`',
    );
  });

  it('항목 이름이 바뀌면 그 문서의 그 항목 링크만 바꾸고 표시 글은 남긴다', () => {
    const doc = new Y.Doc();
    markdownTextOf(doc).insert(
      0,
      '[[API 명세#POST /saves]] [[API 명세# POST /saves |저장]] [[API 명세#POST /saves2]] [[ERD#POST /saves]] `[[API 명세#POST /saves]]`',
    );
    const rename = new Map([['POST /saves', 'POST /saved-postings']]);
    expect(renameWikilinkItems(doc, 'API 명세', rename)).toBe(2);
    expect(selectMarkdown(doc)).toBe(
      '[[API 명세#POST /saved-postings]] [[API 명세# POST /saved-postings |저장]] [[API 명세#POST /saves2]] [[ERD#POST /saves]] `[[API 명세#POST /saves]]`',
    );
  });

  it('두 항목이 맞바꾼 이름을 한 번에 고친다', () => {
    const doc = new Y.Doc();
    markdownTextOf(doc).insert(0, '[[API 명세#GET /a]] [[API 명세#GET /b]]');
    const swapped = new Map([
      ['GET /a', 'GET /b'],
      ['GET /b', 'GET /a'],
    ]);
    expect(renameWikilinkItems(doc, 'API 명세', swapped)).toBe(2);
    expect(selectMarkdown(doc)).toBe('[[API 명세#GET /b]] [[API 명세#GET /a]]');
  });
});
