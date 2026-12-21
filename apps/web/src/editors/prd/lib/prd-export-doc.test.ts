import {
  addPrdRow,
  prdSectionBody,
  seedPrd,
  selectPrdSections,
  setPrdCell,
} from '@polaris/doc-model';
import { PRD_SECTION_KEYS, PrdTableKey } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { prdExportDoc } from '@/editors/prd/lib/prd-export-doc';
import {
  type ExportBlock,
  ExportBlockType,
  exportImageIds,
} from '@/shared/export';

const ASSET_ID = '0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b';
const SECTION_COUNT = PRD_SECTION_KEYS.length;

function newPrd(docName = '') {
  const doc = new Y.Doc();
  seedPrd(doc, { docName });
  return doc;
}

/** y-prosemirror 모양 요소: 이름 · 속성 · 자식 */
function el(
  name: string,
  children: (Y.XmlElement | Y.XmlText)[] = [],
  attrs: Record<string, unknown> = {},
): Y.XmlElement {
  const element = new Y.XmlElement(name);
  for (const [key, value] of Object.entries(attrs)) {
    // y-prosemirror는 숫자 속성을 그대로 둔다(글자로 바꾸지 않는다)
    element.setAttribute(key, value as string);
  }
  element.insert(0, children);
  return element;
}

/** 글자 조각들(서식 포함)을 담은 XmlText. 조각은 붙인 뒤에 넣어야 하므로 넣을 함수를 함께 돌려준다 */
function text(...runs: [string, Record<string, object>?][]) {
  const node = new Y.XmlText();
  const fill = () =>
    runs.forEach(([value, marks]) => node.insert(node.length, value, marks));
  return { node, fill };
}

function sectionBody(doc: Y.Doc, index: number): Y.XmlFragment {
  const section = selectPrdSections(doc)[index]!;
  return prdSectionBody(doc, section.id)!;
}

const headings = (blocks: readonly ExportBlock[]) =>
  blocks.flatMap((block) =>
    block.type === ExportBlockType.Heading && block.level === 1
      ? [block.runs.map((run) => run.text).join('')]
      : [],
  );

/** 절 제목(n번째) 바로 뒤 블록들(다음 절 제목 전까지) */
function sectionBlocks(blocks: readonly ExportBlock[], number: number) {
  const starts = blocks.flatMap((block, index) =>
    block.type === ExportBlockType.Heading && block.level === 1 ? [index] : [],
  );
  const start = starts[number - 1]! + 1;
  return blocks.slice(start, starts[number] ?? blocks.length);
}

describe('PRD → 내보낼 문서 (PRD-14)', () => {
  it('빈 PRD: 머리 제목 · 문서 정보 표 8칸 · 14개 절 제목, 4 · 6 · 11절은 머리 줄만 있는 표', () => {
    const exported = prdExportDoc(newPrd());
    expect(exported.title).toBe('PRD');
    expect(exported.subtitle).toBe('제품 요구사항 명세서');
    const [info, ...rest] = exported.blocks;
    expect(info).toMatchObject({ type: 'table' });
    expect(info?.type === ExportBlockType.Table && info.rows).toHaveLength(8);
    expect(headings(rest)).toHaveLength(SECTION_COUNT);
    expect(headings(rest)[0]).toBe('1. 개요');
    expect(headings(rest)[SECTION_COUNT - 1]).toBe('14. 첨부');

    const users = sectionBlocks(rest, 4);
    expect(users).toEqual([
      {
        type: 'table',
        rows: [
          {
            header: true,
            cells: [
              [{ type: 'paragraph', runs: [{ text: '사용자 유형' }] }],
              [{ type: 'paragraph', runs: [{ text: '설명' }] }],
              [{ type: 'paragraph', runs: [{ text: '주요 니즈' }] }],
            ],
          },
        ],
      },
    ]);
    expect(sectionBlocks(rest, 1)).toEqual([]);
    expect(exportImageIds(exported)).toEqual([]);
  });

  it('문서 정보 표는 이름 칸(굵게) | 값 칸이다', () => {
    const exported = prdExportDoc(newPrd('공고 지원'));
    const info = exported.blocks[0];
    expect(info?.type === ExportBlockType.Table && info.rows[0]).toEqual({
      header: false,
      cells: [
        [{ type: 'paragraph', runs: [{ text: '문서명', bold: true }] }],
        [{ type: 'paragraph', runs: [{ text: '공고 지원' }] }],
      ],
    });
  });

  it('FR 표는 머리 줄 + 행 칸 글자 그대로(줄바꿈 포함)', () => {
    const doc = newPrd();
    const row = addPrdRow(doc, PrdTableKey.enum.functional);
    setPrdCell(doc, { rowId: row, column: 'title' }, '공고 지원');
    setPrdCell(doc, { rowId: row, column: 'detail' }, '첫 줄\n둘째 줄');
    const [table] = sectionBlocks(prdExportDoc(doc).blocks.slice(1), 6);
    expect(
      table?.type === ExportBlockType.Table && table.rows[1]?.cells,
    ).toEqual([
      [{ type: 'paragraph', runs: [{ text: 'FR-01' }] }],
      [{ type: 'paragraph', runs: [{ text: '공고 지원' }] }],
      [{ type: 'paragraph', runs: [] }],
      [{ type: 'paragraph', runs: [{ text: '첫 줄\n둘째 줄' }] }],
      [{ type: 'paragraph', runs: [] }],
    ]);
  });

  it('본문 블록(제목 · 문단 · 목록 · 인용 · 코드 · 구분선 · 표 · 이미지)과 서식(굵게 · 기울임 · 취소선 · 인라인 코드)을 지킨다', () => {
    const doc = newPrd();
    const marked = text(
      ['보통 '],
      ['굵게', { strong: {} }],
      ['기울임', { em: {} }],
      ['취소', { strike: {} }],
      ['코드', { code: {} }],
    );
    const heading = text(['소제목']);
    const item = text(['항목']);
    const quote = text(['인용']);
    const code = text(['const a = 1;']);
    const cell = text(['칸']);
    const head = text(['머리']);
    doc.transact(() => {
      sectionBody(doc, 1).insert(0, [
        el('heading', [heading.node], { level: 2 }),
        el('paragraph', [marked.node, el('hard_break')]),
        el('bullet_list', [el('list_item', [el('paragraph', [item.node])])]),
        el('blockquote', [el('paragraph', [quote.node])]),
        el('code_block', [code.node]),
        el('horizontal_rule'),
        el('table', [
          el('table_row', [el('table_header', [el('paragraph', [head.node])])]),
          el('table_row', [el('table_cell', [el('paragraph', [cell.node])])]),
        ]),
        el('image', [], { assetId: ASSET_ID, width: 320, align: 'center' }),
      ]);
      [marked, heading, item, quote, code, cell, head].forEach((part) =>
        part.fill(),
      );
    });
    const exported = prdExportDoc(doc);
    const blocks = sectionBlocks(exported.blocks.slice(1), 2);
    expect(blocks).toEqual([
      { type: 'heading', level: 3, runs: [{ text: '소제목' }] },
      {
        type: 'paragraph',
        runs: [
          { text: '보통 ' },
          { text: '굵게', bold: true },
          { text: '기울임', italic: true },
          { text: '취소', strike: true },
          { text: '코드', code: true },
          { text: '\n' },
        ],
      },
      {
        type: 'list',
        ordered: false,
        items: [[{ type: 'paragraph', runs: [{ text: '항목' }] }]],
      },
      {
        type: 'quote',
        blocks: [{ type: 'paragraph', runs: [{ text: '인용' }] }],
      },
      { type: 'code', text: 'const a = 1;' },
      { type: 'rule' },
      {
        type: 'table',
        rows: [
          {
            header: true,
            cells: [[{ type: 'paragraph', runs: [{ text: '머리' }] }]],
          },
          {
            header: false,
            cells: [[{ type: 'paragraph', runs: [{ text: '칸' }] }]],
          },
        ],
      },
      { type: 'image', assetId: ASSET_ID, width: 320, align: 'center' },
    ]);
    expect(exportImageIds(exported)).toEqual([ASSET_ID]);
  });
});
