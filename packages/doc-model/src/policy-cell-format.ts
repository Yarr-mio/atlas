/** 셀 서식(POL-21): 블록 하나 + 글자 꾸밈 여럿. 셀 전체에 걸린다. 저장은 공백으로 이은 글자 */
export const CellBlock = {
  Paragraph: 'paragraph',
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
export type CellBlock = (typeof CellBlock)[keyof typeof CellBlock];

export const CellMark = {
  Bold: 'bold',
  Italic: 'italic',
  Strike: 'strike',
  InlineCode: 'inline-code',
} as const;
export type CellMark = (typeof CellMark)[keyof typeof CellMark];

export type CellFormatOption = CellBlock | CellMark;

export interface CellFormat {
  readonly block: CellBlock;
  readonly marks: readonly CellMark[];
}

const BLOCKS: ReadonlySet<string> = new Set(Object.values(CellBlock));
const MARKS: readonly CellMark[] = Object.values(CellMark);

const isBlock = (token: string): token is CellBlock => BLOCKS.has(token);
const isMark = (token: string): token is CellMark =>
  (MARKS as readonly string[]).includes(token);

const SEPARATOR = ' ';

export function parseCellFormat(value: string | undefined): CellFormat {
  const tokens = (value ?? '').split(SEPARATOR);
  return {
    block: tokens.find(isBlock) ?? CellBlock.Paragraph,
    marks: MARKS.filter((mark) => tokens.includes(mark)),
  };
}

export function serializeCellFormat(format: CellFormat): string {
  const block = format.block === CellBlock.Paragraph ? [] : [format.block];
  return [...block, ...format.marks].join(SEPARATOR);
}

/** 블록은 바꾸고, 꾸밈은 켜고 끈다 */
export function applyCellFormat(
  format: CellFormat,
  option: CellFormatOption,
): CellFormat {
  if (isMark(option)) {
    const marks = format.marks.includes(option)
      ? format.marks.filter((mark) => mark !== option)
      : MARKS.filter((mark) => mark === option || format.marks.includes(mark));
    return { ...format, marks };
  }
  return { ...format, block: option };
}
