import { CellBlock, type CellFormatOption, CellMark } from '@polaris/doc-model';

export interface CellFormatChoice {
  readonly option: CellFormatOption;
  readonly label: string;
}

/** 셀 안 `/` "셀 서식" 메뉴(POL-21): PRD 블록 메뉴에서 이미지 · 표를 뺀 것 */
export const CELL_FORMAT_CHOICES: readonly CellFormatChoice[] = [
  { option: CellBlock.Paragraph, label: '텍스트' },
  { option: CellBlock.Heading1, label: '제목 1' },
  { option: CellBlock.Heading2, label: '제목 2' },
  { option: CellBlock.Heading3, label: '제목 3' },
  { option: CellBlock.Heading4, label: '제목 4' },
  { option: CellBlock.Bullet, label: '글머리 목록' },
  { option: CellBlock.Ordered, label: '번호 목록' },
  { option: CellBlock.Quote, label: '인용' },
  { option: CellBlock.Code, label: '코드 블록' },
  { option: CellBlock.Divider, label: '구분선' },
  { option: CellMark.Bold, label: '굵게' },
  { option: CellMark.Italic, label: '기울임' },
  { option: CellMark.Strike, label: '취소선' },
  { option: CellMark.InlineCode, label: '인라인 코드' },
];

export function filterCellFormats(query: string): CellFormatChoice[] {
  const needle = query.trim();
  return CELL_FORMAT_CHOICES.filter((choice) => choice.label.includes(needle));
}

export interface SlashQuery {
  /** `/` 자리 */
  readonly start: number;
  readonly query: string;
}

/** 글 맨 앞이나 공백 · 줄바꿈 바로 뒤에서 친 `/`부터 커서까지 */
const SLASH_PATTERN = /(?:^|\s)\/([^\s/]*)$/u;
const SLASH = '/';

export function slashQueryAt(text: string, caret: number): SlashQuery | null {
  const before = text.slice(0, caret);
  const match = SLASH_PATTERN.exec(before);
  if (!match) {
    return null;
  }
  const query = match[1] ?? '';
  return { start: before.length - query.length - SLASH.length, query };
}

/** 고른 뒤 `/검색어`를 지운 글 */
export function withoutSlash(text: string, slash: SlashQuery): string {
  return (
    text.slice(0, slash.start) +
    text.slice(slash.start + SLASH.length + slash.query.length)
  );
}
