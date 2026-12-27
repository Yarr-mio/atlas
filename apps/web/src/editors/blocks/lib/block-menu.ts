import { PrdMarkType } from '@polaris/schema';
import { setBlockType, toggleMark, wrapIn } from 'prosemirror-commands';
import type { Node, NodeType, Schema } from 'prosemirror-model';
import { wrapInList } from 'prosemirror-schema-list';
import { type Command, TextSelection } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import {
  type BlockNodeName,
  blockMarksOf,
  blockNodesOf,
  HEADING_LEVELS,
  type HeadingLevel,
  isEmptyParagraph,
} from '@/editors/blocks/lib/block-schema';
import type { SlashQuery } from '@/editors/blocks/lib/slash-query';

const M = PrdMarkType.enum;

/** 블록 편집기 기본 `/` 메뉴 항목(PRD-6) */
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
  Divider: 'divider',
  Bold: 'bold',
  Italic: 'italic',
  Strike: 'strike',
  InlineCode: 'inline-code',
} as const;
export type BlockId = (typeof BlockId)[keyof typeof BlockId];

export interface BlockMenuItem {
  /** BlockId 또는 문서가 더한 항목(PRD 표 · 이미지)의 이름 */
  id: string;
  label: string;
  /** 메뉴의 묶음 이름, 없으면 묶음 제목 없이 그림 */
  group?: string;
  /** 이름 말고도 찾을 수 있는 글 */
  keywords?: string;
  /** 이름 앞에 아바타를 그릴 팀원 항목 */
  person?: true;
  /** 고르면 할 일. `/검색어`를 지운 뒤 부른다 */
  run: (view: EditorView) => void;
}

export const HEADING_IDS = {
  1: BlockId.Heading1,
  2: BlockId.Heading2,
  3: BlockId.Heading3,
  4: BlockId.Heading4,
} as const satisfies Readonly<Record<HeadingLevel, BlockId>>;

function run(view: EditorView, command: Command): void {
  command(view.state, view.dispatch);
}

/** 문서마다 스키마가 달라 지금 상태의 스키마에서 노드를 찾아 명령을 만든다 */
function withNodes(
  make: (nodes: Readonly<Record<BlockNodeName, NodeType>>) => Command,
): Command {
  return (state, dispatch, view) =>
    make(blockNodesOf(state.schema))(state, dispatch, view);
}

/** 빈 자리에 서식을 켜 두어 이어서 치는 글자에 적용한다 */
function toggleMarkNamed(name: PrdMarkType): Command {
  return (state, dispatch, view) =>
    toggleMark(blockMarksOf(state.schema)[name])(state, dispatch, view);
}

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
  dispatch?.(
    state.tr.insert(after, blockNodesOf(state.schema).paragraph.create()),
  );
  return true;
};

/**
 * 지금 문단을 블록(구분선 · PRD 표)으로 바꾸고 뒤에 빈 문단을 둔다. 글이 있는 문단은 남기고 바로 뒤에 넣는다.
 * cursorInside가 있으면 블록 시작에서 그만큼 들어간 자리, 없으면 뒤 빈 문단에 커서를 둔다
 */
export function replaceParagraph(
  make: (schema: Schema) => Node,
  cursorInside?: number,
): Command {
  return (state, dispatch) => {
    const block = make(state.schema);
    const { $from } = state.selection;
    const before =
      $from.parent.content.size === 0 ? $from.before() : $from.after();
    const tr = state.tr.replaceWith(before, $from.after(), [
      block,
      blockNodesOf(state.schema).paragraph.create(),
    ]);
    const cursor = before + (cursorInside ?? block.nodeSize + 1);
    dispatch?.(tr.setSelection(TextSelection.create(tr.doc, cursor)));
    return true;
  };
}

function commandItem(
  id: BlockId,
  label: string,
  command: Command,
): BlockMenuItem {
  return { id, label, run: (view) => run(view, command) };
}

/** 고르면 뒤에 빈 줄을 하나 만들어 둔다. 커서는 고른 블록 안에 남는다 */
function lineItem(id: BlockId, label: string, command: Command): BlockMenuItem {
  return {
    id,
    label,
    run: (view) => {
      run(view, command);
      run(view, ensureNextLine);
    },
  };
}

const TEXT_BLOCK_ITEMS: readonly BlockMenuItem[] = [
  commandItem(
    BlockId.Text,
    '텍스트',
    withNodes((nodes) => setBlockType(nodes.paragraph)),
  ),
  ...HEADING_LEVELS.map((level) =>
    lineItem(
      HEADING_IDS[level],
      `제목 ${level}`,
      withNodes((nodes) => setBlockType(nodes.heading, { level })),
    ),
  ),
  lineItem(
    BlockId.BulletList,
    '글머리 목록',
    withNodes((nodes) => wrapInList(nodes.bullet_list)),
  ),
  lineItem(
    BlockId.OrderedList,
    '번호 목록',
    withNodes((nodes) => wrapInList(nodes.ordered_list)),
  ),
  lineItem(
    BlockId.Quote,
    '인용',
    withNodes((nodes) => wrapIn(nodes.blockquote)),
  ),
  lineItem(
    BlockId.CodeBlock,
    '코드 블록',
    withNodes((nodes) => setBlockType(nodes.code_block)),
  ),
];

const DIVIDER_ITEM = commandItem(
  BlockId.Divider,
  '구분선',
  replaceParagraph((schema) => blockNodesOf(schema).horizontal_rule.create()),
);

const MARK_ITEMS: readonly BlockMenuItem[] = [
  commandItem(BlockId.Bold, '굵게', toggleMarkNamed(M.strong)),
  commandItem(BlockId.Italic, '기울임', toggleMarkNamed(M.em)),
  commandItem(BlockId.Strike, '취소선', toggleMarkNamed(M.strike)),
  commandItem(BlockId.InlineCode, '인라인 코드', toggleMarkNamed(M.code)),
];

/**
 * `/` 메뉴 항목(PRD-6). 순서가 메뉴 순서다.
 * 문서가 더하는 블록(PRD 표 · 이미지)은 코드 블록과 구분선 사이에 온다
 */
export function blockMenuItems(
  inserted: readonly BlockMenuItem[] = [],
): BlockMenuItem[] {
  return [...TEXT_BLOCK_ITEMS, ...inserted, DIVIDER_ITEM, ...MARK_ITEMS];
}

const SPACES = /\s+/g;

function normalize(text: string): string {
  return text.replace(SPACES, '').toLowerCase();
}

/** 친 글자가 이름에 들어간 항목만(PRD-6). 빈 글자면 모두 */
export function filterBlocks(
  items: readonly BlockMenuItem[],
  query: string,
): BlockMenuItem[] {
  const needle = normalize(query);
  return items.filter(({ label, keywords = '' }) =>
    [label, keywords].some((text) => normalize(text).includes(needle)),
  );
}

/** 메뉴에서 고른 항목을 적용한다. `/검색어`는 먼저 지운다 */
export function applyBlock(
  view: EditorView,
  item: BlockMenuItem,
  slash: SlashQuery,
): void {
  view.dispatch(view.state.tr.delete(slash.from, slash.to));
  item.run(view);
  view.focus();
}
