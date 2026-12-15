import {
  type PrdElement,
  PrdMarkType,
  type PrdNode,
  PrdNodeType,
} from '@polaris/schema';

const N = PrdNodeType.enum;
const M = PrdMarkType.enum;
const LINE_BREAK = '\n';
const TOKEN_SEPARATOR = ' ';
const HeadingLevel = { One: 1, Two: 2, Three: 3, Four: 4 } as const;

/** 예전 셀 서식(W04 결정 3) 글자의 블록 낱말. 셀 전체에 걸렸다 */
const LegacyBlock = {
  Heading1: 'h1',
  Heading2: 'h2',
  Heading3: 'h3',
  Heading4: 'h4',
  Bullet: 'bullet',
  Ordered: 'ordered',
  Quote: 'quote',
  Code: 'code',
  Divider: 'divider',
} as const;
type LegacyBlock = (typeof LegacyBlock)[keyof typeof LegacyBlock];

/** 예전 꾸밈 낱말 → 블록 편집기 꾸밈 */
const LEGACY_MARKS: Readonly<Record<string, PrdMarkType>> = {
  bold: M.strong,
  italic: M.em,
  strike: M.strike,
  'inline-code': M.code,
};

type Marks = Partial<Record<PrdMarkType, object>>;

function inline(line: string, marks: Marks): PrdNode[] {
  if (line === '') {
    return [];
  }
  return Object.keys(marks).length === 0
    ? [{ type: 'text', text: line }]
    : [{ type: 'text', text: line, marks }];
}

const element = (
  type: PrdNodeType,
  content: PrdNode[],
  attrs?: Record<string, unknown>,
): PrdElement => (attrs ? { type, attrs, content } : { type, content });

const heading =
  (level: number) =>
  (lines: readonly string[], marks: Marks): PrdNode[] =>
    lines.map((line) => element(N.heading, inline(line, marks), { level }));

const paragraphs = (lines: readonly string[], marks: Marks): PrdNode[] =>
  lines.map((line) => element(N.paragraph, inline(line, marks)));

const list =
  (type: PrdNodeType) =>
  (lines: readonly string[], marks: Marks): PrdNode[] => [
    element(
      type,
      lines.map((line) =>
        element(N.list_item, [element(N.paragraph, inline(line, marks))]),
      ),
    ),
  ];

/** 블록 낱말마다: 줄마다 그 서식의 블록(목록 · 인용은 하나로 감싸고, 코드는 글 전체가 한 블록) */
const LEGACY_BLOCKS: Readonly<
  Record<LegacyBlock, (lines: readonly string[], marks: Marks) => PrdNode[]>
> = {
  [LegacyBlock.Heading1]: heading(HeadingLevel.One),
  [LegacyBlock.Heading2]: heading(HeadingLevel.Two),
  [LegacyBlock.Heading3]: heading(HeadingLevel.Three),
  [LegacyBlock.Heading4]: heading(HeadingLevel.Four),
  [LegacyBlock.Bullet]: list(N.bullet_list),
  [LegacyBlock.Ordered]: list(N.ordered_list),
  [LegacyBlock.Quote]: (lines, marks) => [
    element(N.blockquote, paragraphs(lines, marks)),
  ],
  [LegacyBlock.Code]: (lines) => [
    element(N.code_block, inline(lines.join(LINE_BREAK), {})),
  ],
  [LegacyBlock.Divider]: (lines, marks) => [
    element(N.horizontal_rule, []),
    ...paragraphs(lines, marks),
  ],
};

const isLegacyBlock = (token: string): token is LegacyBlock =>
  Object.hasOwn(LEGACY_BLOCKS, token);

/**
 * 예전 셀(`cell:` 글자 + `format:` 셀 전체 서식)을 블록 본문으로 읽는다.
 * 줄마다 그 서식의 블록을 두고, 꾸밈은 글 전체에 건다. 서식이 없으면 줄마다 문단
 */
export function legacyCellBlocks(
  text: string,
  format: string | undefined,
): PrdNode[] {
  const tokens = (format ?? '').split(TOKEN_SEPARATOR);
  const marks: Marks = Object.fromEntries(
    tokens.flatMap((token) => {
      const mark = Object.hasOwn(LEGACY_MARKS, token)
        ? LEGACY_MARKS[token]
        : undefined;
      return mark ? [[mark, {}]] : [];
    }),
  );
  const lines = text.split(LINE_BREAK);
  const block = tokens.find(isLegacyBlock);
  return block ? LEGACY_BLOCKS[block](lines, marks) : paragraphs(lines, marks);
}
