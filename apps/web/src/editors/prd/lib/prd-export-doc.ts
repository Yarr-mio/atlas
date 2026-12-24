import {
  prdBodyJson,
  prdSectionBody,
  selectPrdInfo,
  selectPrdSections,
  selectPrdTable,
} from '@polaris/doc-model';
import {
  PRD_COLUMN_LABELS,
  PRD_IMAGE_NODE,
  PRD_INFO_FIELDS,
  PRD_INFO_LABELS,
  PRD_TABLE_COLUMNS,
  PrdImageAlign,
  type PrdNode,
  PrdNodeType,
  type PrdTableKey,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { PRD_SUBTITLE, PRD_TITLE } from '@/editors/prd/lib/prd-title';
import { tableOfSection } from '@/editors/prd/lib/prd-table-config';
import {
  ExportAlign,
  type ExportBlock,
  ExportBlockType,
  type ExportDoc,
  type ExportHeadingLevel,
  type ExportRun,
  type ExportTableRow,
  LINE_BREAK,
} from '@/shared/export';

/** 절 제목이 제목 1이라 본문 제목 1~4는 한 단계씩 내린다 */
const SECTION_LEVEL: ExportHeadingLevel = 1;
const MIN_BODY_LEVEL = 1;
const MAX_BODY_LEVEL = 4;
const TEXT_NODE = 'text';

type Marks = Readonly<
  Partial<Record<'strong' | 'em' | 'strike' | 'code', unknown>>
>;

const isElement = (node: PrdNode): node is PrdElementNode =>
  'content' in node && Array.isArray(node.content);

function textRun(text: string, marks: Marks | undefined): ExportRun {
  return {
    text,
    ...(marks?.strong === undefined ? {} : { bold: true }),
    ...(marks?.em === undefined ? {} : { italic: true }),
    ...(marks?.strike === undefined ? {} : { strike: true }),
    ...(marks?.code === undefined ? {} : { code: true }),
  };
}

/** 글자 · 줄바꿈 노드 → 글자 조각 */
function inlineRuns(nodes: readonly PrdNode[]): ExportRun[] {
  return nodes.flatMap((node): ExportRun[] => {
    if (node.type === TEXT_NODE && 'text' in node) {
      return [textRun(node.text, node.marks)];
    }
    if (node.type === PrdNodeType.enum.hard_break) {
      return [{ text: LINE_BREAK }];
    }
    return [];
  });
}

const plainText = (nodes: readonly PrdNode[]) =>
  inlineRuns(nodes)
    .map((run) => run.text)
    .join('');

function headingLevel(attrs: Record<string, unknown> | undefined) {
  const level = Number(attrs?.['level']);
  const clamped = Number.isInteger(level)
    ? Math.min(MAX_BODY_LEVEL, Math.max(MIN_BODY_LEVEL, level))
    : MIN_BODY_LEVEL;
  return (clamped + SECTION_LEVEL) as ExportHeadingLevel;
}

function imageAlign(value: unknown): ExportAlign {
  const parsed = PrdImageAlign.safeParse(value);
  return parsed.success
    ? ExportAlign[capitalized(parsed.data)]
    : ExportAlign.Left;
}

const capitalized = (align: PrdImageAlign) =>
  (align.charAt(0).toUpperCase() + align.slice(1)) as keyof typeof ExportAlign;

function tableRows(nodes: readonly PrdNode[]): ExportTableRow[] {
  return nodes.filter(isElement).map((row) => {
    const cells = row.content.filter(isElement);
    return {
      header:
        cells.length > 0 &&
        cells.every((cell) => cell.type === PrdNodeType.enum.table_header),
      cells: cells.map((cell) => bodyBlocks(cell.content)),
    };
  });
}

type PrdElementNode = Extract<PrdNode, { content: PrdNode[] }>;

const listBlock = (node: PrdElementNode): ExportBlock => ({
  type: ExportBlockType.List,
  ordered: node.type === PrdNodeType.enum.ordered_list,
  items: node.content.filter(isElement).map((item) => bodyBlocks(item.content)),
});

/** 블록 종류별 바꾸기. 목록 항목 · 표 행 · 칸 · 줄바꿈은 부모가 읽는다 */
const ELEMENT_BLOCK: Partial<
  Record<PrdNodeType, (node: PrdElementNode) => ExportBlock>
> = {
  paragraph: (node) => ({
    type: ExportBlockType.Paragraph,
    runs: inlineRuns(node.content),
  }),
  heading: (node) => ({
    type: ExportBlockType.Heading,
    level: headingLevel(node.attrs),
    runs: inlineRuns(node.content),
  }),
  bullet_list: listBlock,
  ordered_list: listBlock,
  blockquote: (node) => ({
    type: ExportBlockType.Quote,
    blocks: bodyBlocks(node.content),
  }),
  code_block: (node) => ({
    type: ExportBlockType.Code,
    text: plainText(node.content),
  }),
  horizontal_rule: () => ({ type: ExportBlockType.Rule }),
  table: (node) => ({
    type: ExportBlockType.Table,
    rows: tableRows(node.content),
  }),
};

/** 이미지 노드 속성(편집기는 너비가 없으면 null로 둔다). 파일 id가 없으면 null */
function imageBlock(
  attrs: Readonly<Record<string, unknown>>,
): ExportBlock | null {
  const { assetId, width } = attrs;
  if (typeof assetId !== 'string' || assetId === '') {
    return null;
  }
  return {
    type: ExportBlockType.Image,
    assetId,
    ...(typeof width === 'number' && width > 0 ? { width } : {}),
    align: imageAlign(attrs['align']),
  };
}

/** 본문 블록 하나 → 내보낼 블록. 모르는 노드는 뺀다 */
function bodyBlock(node: PrdNode): ExportBlock[] {
  if (node.type === PRD_IMAGE_NODE) {
    const image = 'attrs' in node ? imageBlock(node.attrs ?? {}) : null;
    return image ? [image] : [];
  }
  const convert = isElement(node) ? ELEMENT_BLOCK[node.type] : undefined;
  return convert && isElement(node) ? [convert(node)] : [];
}

/** 본문 블록 JSON을 내보낼 블록으로 바꿈, 장애 리포트도 사용 */
export function bodyBlocks(nodes: readonly PrdNode[]): ExportBlock[] {
  return nodes.flatMap(bodyBlock);
}

const cellBlocks = (text: string): ExportBlock[] => [
  { type: ExportBlockType.Paragraph, runs: text ? [{ text }] : [] },
];

/** 4 · 6 · 11절 표: 머리 줄 + 행(칸 글자 그대로) */
function sectionTable(doc: Y.Doc, table: PrdTableKey): ExportBlock {
  const columns: readonly string[] = PRD_TABLE_COLUMNS[table];
  const head: ExportTableRow = {
    header: true,
    cells: columns.map((column) =>
      cellBlocks(PRD_COLUMN_LABELS[column as keyof typeof PRD_COLUMN_LABELS]),
    ),
  };
  const rows = selectPrdTable(doc, table).map((row): ExportTableRow => ({
    header: false,
    cells: columns.map((column) =>
      cellBlocks((row.cells as Readonly<Record<string, string>>)[column] ?? ''),
    ),
  }));
  return { type: ExportBlockType.Table, rows: [head, ...rows] };
}

/** 문서 정보 표 8칸: 이름 칸(굵게) | 값 칸 */
function infoTable(doc: Y.Doc): ExportBlock {
  const info = selectPrdInfo(doc);
  return {
    type: ExportBlockType.Table,
    rows: PRD_INFO_FIELDS.map((field) => ({
      header: false,
      cells: [
        [
          {
            type: ExportBlockType.Paragraph,
            runs: [{ text: PRD_INFO_LABELS[field], bold: true }],
          },
        ],
        cellBlocks(info[field]),
      ],
    })),
  };
}

/**
 * 지금 PRD → 내보낼 문서(PRD-14): 제목 → 문서 정보 표 → 14개 절(절 제목 · 4 · 6 · 11절 표 · 본문 블록).
 * 본문 서식(굵게 · 기울임 · 취소선 · 인라인 코드)은 글자 조각에 남긴다. 목차 · 빈 칸 안내 문구는 넣지 않는다
 */
export function prdExportDoc(doc: Y.Doc): ExportDoc {
  const sections = selectPrdSections(doc).flatMap((section): ExportBlock[] => {
    const table = tableOfSection(section.key);
    const body = prdSectionBody(doc, section.id);
    return [
      {
        type: ExportBlockType.Heading,
        level: SECTION_LEVEL,
        runs: [{ text: `${section.number}. ${section.title}` }],
      },
      ...(table ? [sectionTable(doc, table)] : []),
      ...(body ? bodyBlocks(prdBodyJson(body)) : []),
    ];
  });
  return {
    title: PRD_TITLE,
    subtitle: PRD_SUBTITLE,
    blocks: [infoTable(doc), ...sections],
  };
}
