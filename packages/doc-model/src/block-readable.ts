import {
  PRD_IMAGE_NODE,
  PRD_SCOPE_SUBHEADINGS,
  type PrdElement,
  type PrdNode,
  PrdNodeType,
} from '@polaris/schema';

const N = PrdNodeType.enum;
const LINE_BREAK = '\n';
const TRAILING_BLANK_LINES = /\n+$/u;
const BULLET = '• ';
const CELL_SEPARATOR = ' | ';
const IMAGE_TEXT = '[이미지]';
const DIVIDER_TEXT = '---';
const FIRST_NUMBER = 1;

const SEEDED_SUBHEADINGS: ReadonlySet<string> = new Set(PRD_SCOPE_SUBHEADINGS);

function childrenOf(node: PrdNode): readonly PrdNode[] {
  return 'content' in node ? node.content : [];
}

function inlineText(node: PrdNode): string {
  if ('text' in node) {
    return node.text;
  }
  if (node.type === PRD_IMAGE_NODE) {
    return IMAGE_TEXT;
  }
  return node.type === N.hard_break ? LINE_BREAK : '';
}

const textOf = (node: PrdNode) => childrenOf(node).map(inlineText).join('');

/** 목록 항목: 첫 줄 앞에 표시를 붙이고 나머지 줄은 그만큼 들여 쓴다 */
function itemLines(item: PrdNode, marker: string): string[] {
  const indent = ' '.repeat(marker.length);
  const lines = childrenOf(item).flatMap(blockLines);
  return (lines.length > 0 ? lines : ['']).map(
    (line, index) => `${index === 0 ? marker : indent}${line}`,
  );
}

function orderedLines({ attrs, content }: PrdElement): string[] {
  const start = typeof attrs?.order === 'number' ? attrs.order : FIRST_NUMBER;
  return content.flatMap((item, index) =>
    itemLines(item, `${start + index}. `),
  );
}

const rowLine = (row: PrdNode) =>
  childrenOf(row)
    .map((cell) => childrenOf(cell).flatMap(blockLines).join(' '))
    .join(CELL_SEPARATOR);

function blockLines(node: PrdNode): string[] {
  switch (node.type) {
    case PRD_IMAGE_NODE:
      return [IMAGE_TEXT];
    case N.horizontal_rule:
      return [DIVIDER_TEXT];
    case N.paragraph:
    case N.heading:
    case N.code_block:
      return textOf(node).split(LINE_BREAK);
    case N.bullet_list:
      return childrenOf(node).flatMap((item) => itemLines(item, BULLET));
    case N.ordered_list:
      return orderedLines(node);
    case N.table:
      return childrenOf(node).map(rowLine);
    default:
      return childrenOf(node).flatMap(blockLines);
  }
}

/** 적은 내용이 없는 블록인지. 이미지 · 구분선 · 표는 글이 없어도 넣은 내용이다 */
function isBlank(node: PrdNode): boolean {
  if ('text' in node) {
    return node.text.trim() === '';
  }
  if (
    node.type === PRD_IMAGE_NODE ||
    node.type === N.horizontal_rule ||
    node.type === N.table
  ) {
    return false;
  }
  return childrenOf(node).every(isBlank);
}

/** 블록 본문 → 줄바꿈 · 목록 · 표를 지킨 글(제안의 변경 전후). 적은 내용이 없으면 null */
export function readableBlocks(blocks: readonly PrdNode[]): string | null {
  return blocks.every(isBlank)
    ? null
    : blocks
        .flatMap(blockLines)
        .join(LINE_BREAK)
        .replace(TRAILING_BLANK_LINES, '');
}

/** 처음 값으로 넣은 범위 절 소제목(`포함 범위` · `제외 범위`). 사용자가 쓴 내용이 아니다 */
const isSeededSubheading = (node: PrdNode) =>
  node.type === N.heading && SEEDED_SUBHEADINGS.has(textOf(node));

/** PRD 절 본문 → 글. 처음 소제목 말고 적은 내용이 없으면 빈 절이라 null */
export function readablePrdBody(blocks: readonly PrdNode[]): string | null {
  return blocks.every((node) => isSeededSubheading(node) || isBlank(node))
    ? null
    : readableBlocks(blocks);
}
