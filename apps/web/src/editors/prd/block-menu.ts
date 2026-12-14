import { setBlockType, toggleMark, wrapIn } from 'prosemirror-commands';
import type { Node } from 'prosemirror-model';
import { wrapInList } from 'prosemirror-schema-list';
import { type Command, TextSelection } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import {
  HEADING_LEVELS,
  type HeadingLevel,
  isEmptyParagraph,
  prdMarks,
  prdNodes,
} from '@/editors/prd/prd-schema';
import type { SlashQuery } from '@/editors/prd/slash-query';

/** `/` 블록 메뉴 항목(PRD-6). 순서가 메뉴 순서다 */
export const BlockId = {
  Text: 'text',
  Heading1: 'heading-1',
  Heading2: 'heading-2',
  Heading3: 'heading-3',
  Heading4: 'heading-4',
  BulletList: 'bullet-list',
  OrderedList: 'ordered-list',
  Quote: 'quote',
  CodeBlock: 'code-block',
  Table: 'table',
  Image: 'image',
  Divider: 'divider',
  Bold: 'bold',
  Italic: 'italic',
  Strike: 'strike',
  InlineCode: 'inline-code',
} as const;
export type BlockId = (typeof BlockId)[keyof typeof BlockId];

export interface BlockItem {
  id: BlockId;
  label: string;
}

export const HEADING_IDS = {
  1: BlockId.Heading1,
  2: BlockId.Heading2,
  3: BlockId.Heading3,
  4: BlockId.Heading4,
} as const satisfies Readonly<Record<HeadingLevel, BlockId>>;

export const BLOCK_ITEMS: readonly BlockItem[] = [
  { id: BlockId.Text, label: '텍스트' },
  ...HEADING_LEVELS.map((level) => ({
    id: HEADING_IDS[level],
    label: `제목 ${level}`,
  })),
  { id: BlockId.BulletList, label: '글머리 목록' },
  { id: BlockId.OrderedList, label: '번호 목록' },
  { id: BlockId.Quote, label: '인용' },
  { id: BlockId.CodeBlock, label: '코드 블록' },
  { id: BlockId.Table, label: '표' },
  { id: BlockId.Image, label: '이미지' },
  { id: BlockId.Divider, label: '구분선' },
  { id: BlockId.Bold, label: '굵게' },
  { id: BlockId.Italic, label: '기울임' },
  { id: BlockId.Strike, label: '취소선' },
  { id: BlockId.InlineCode, label: '인라인 코드' },
];

const SPACES = /\s+/g;

function normalize(text: string): string {
  return text.replace(SPACES, '').toLowerCase();
}

/** 친 글자가 이름에 들어간 항목만(PRD-6). 빈 글자면 모두 */
export function filterBlocks(query: string): BlockItem[] {
  const needle = normalize(query);
  return BLOCK_ITEMS.filter((item) => normalize(item.label).includes(needle));
}

/** 표(PRD+3): 머리 행 포함 3행 × 2열 */
const TABLE_BODY_ROWS = 2;
const TABLE_COLUMNS = 2;

function emptyRow(cell: typeof prdNodes.table_cell): Node {
  const cells = Array.from({ length: TABLE_COLUMNS }, () => {
    const filled = cell.createAndFill();
    if (!filled) {
      throw new Error('빈 칸을 만들 수 없다');
    }
    return filled;
  });
  return prdNodes.table_row.create(null, cells);
}

export function emptyTable(): Node {
  return prdNodes.table.create(null, [
    emptyRow(prdNodes.table_header),
    ...Array.from({ length: TABLE_BODY_ROWS }, () =>
      emptyRow(prdNodes.table_cell),
    ),
  ]);
}

/** 표 첫 칸 문단 안까지 들어가는 깊이(table > row > cell > paragraph) */
const TABLE_FIRST_TEXT_DEPTH = 4;

/** 지금 문단을 블록(표 · 구분선)으로 바꾸고 커서를 그 안 · 뒤에 둔다 */
function replaceParagraph(block: Node, cursorInside: boolean): Command {
  return (state, dispatch) => {
    const { $from } = state.selection;
    const before = $from.before();
    const tr = state.tr.replaceWith(before, $from.after(), [
      block,
      prdNodes.paragraph.create(),
    ]);
    const cursor = cursorInside
      ? before + TABLE_FIRST_TEXT_DEPTH
      : before + block.nodeSize + 1;
    dispatch?.(tr.setSelection(TextSelection.create(tr.doc, cursor)));
    return true;
  };
}

/** 굵게 · 기울임 · 취소선 · 인라인 코드는 빈 자리에 서식을 켜 두어 이어서 치는 글자에 적용한다 */
const COMMANDS: Readonly<
  Record<Exclude<BlockId, typeof BlockId.Image>, () => Command>
> = {
  [BlockId.Text]: () => setBlockType(prdNodes.paragraph),
  [BlockId.Heading1]: () => setBlockType(prdNodes.heading, { level: 1 }),
  [BlockId.Heading2]: () => setBlockType(prdNodes.heading, { level: 2 }),
  [BlockId.Heading3]: () => setBlockType(prdNodes.heading, { level: 3 }),
  [BlockId.Heading4]: () => setBlockType(prdNodes.heading, { level: 4 }),
  [BlockId.BulletList]: () => wrapInList(prdNodes.bullet_list),
  [BlockId.OrderedList]: () => wrapInList(prdNodes.ordered_list),
  [BlockId.Quote]: () => wrapIn(prdNodes.blockquote),
  [BlockId.CodeBlock]: () => setBlockType(prdNodes.code_block),
  [BlockId.Table]: () => replaceParagraph(emptyTable(), true),
  [BlockId.Divider]: () =>
    replaceParagraph(prdNodes.horizontal_rule.create(), false),
  [BlockId.Bold]: () => toggleMark(prdMarks.strong),
  [BlockId.Italic]: () => toggleMark(prdMarks.em),
  [BlockId.Strike]: () => toggleMark(prdMarks.strike),
  [BlockId.InlineCode]: () => toggleMark(prdMarks.code),
};

function run(view: EditorView, command: Command): void {
  command(view.state, view.dispatch);
}

/** 고르면 뒤에 빈 줄을 하나 만들어 두는 블록. 커서는 고른 블록 안에 남는다 */
const NEEDS_NEXT_LINE: ReadonlySet<BlockId> = new Set([
  ...Object.values(HEADING_IDS),
  BlockId.BulletList,
  BlockId.OrderedList,
  BlockId.Quote,
  BlockId.CodeBlock,
]);

/** 커서가 든 맨 위 블록 바로 뒤가 빈 문단이 아니면 빈 문단을 넣는다 */
const ensureNextLine: Command = (state, dispatch) => {
  const { $from } = state.selection;
  if ($from.depth === 0) {
    return false;
  }
  const after = $from.after(1);
  if (isEmptyParagraph(state.doc.nodeAt(after))) {
    return false;
  }
  dispatch?.(state.tr.insert(after, prdNodes.paragraph.create()));
  return true;
};

/** 메뉴에서 고른 블록을 적용한다. `/검색어`는 지우고, 이미지는 고를 창을 연다. 블록 뒤에는 빈 줄을 둔다 */
export function applyBlock(
  view: EditorView,
  id: BlockId,
  slash: SlashQuery,
  onPickImage: (view: EditorView) => void,
): void {
  view.dispatch(view.state.tr.delete(slash.from, slash.to));
  if (id === BlockId.Image) {
    onPickImage(view);
  } else {
    run(view, COMMANDS[id]());
  }
  if (NEEDS_NEXT_LINE.has(id)) {
    run(view, ensureNextLine);
  }
  view.focus();
}
