import { Fragment, type Node, type NodeType } from 'prosemirror-model';
import { type Command, NodeSelection, Selection } from 'prosemirror-state';
import { BlockId, HEADING_IDS } from '@/editors/prd/block-menu';
import {
  HEADING_LEVELS,
  type HeadingLevel,
  prdNodes,
  prdSchema,
} from '@/editors/prd/prd-schema';

/** 손잡이 메뉴로 바꿀 수 있는 블록 종류(PRD+6). 순서가 메뉴 순서다 */
export const BLOCK_KINDS = [
  BlockId.Text,
  BlockId.Heading1,
  BlockId.Heading2,
  BlockId.Heading3,
  BlockId.Heading4,
  BlockId.BulletList,
  BlockId.OrderedList,
  BlockId.Quote,
  BlockId.CodeBlock,
] as const;
export type BlockKind = (typeof BLOCK_KINDS)[number];
type HeadingKind = (typeof HEADING_IDS)[HeadingLevel];

const LEVEL_OF_KIND: ReadonlyMap<BlockKind, HeadingLevel> = new Map(
  HEADING_LEVELS.map((level) => [HEADING_IDS[level], level]),
);

const KIND_OF_TYPE: Readonly<Partial<Record<string, BlockKind>>> = {
  [prdNodes.paragraph.name]: BlockId.Text,
  [prdNodes.bullet_list.name]: BlockId.BulletList,
  [prdNodes.ordered_list.name]: BlockId.OrderedList,
  [prdNodes.blockquote.name]: BlockId.Quote,
  [prdNodes.code_block.name]: BlockId.CodeBlock,
};

/** 맨 위 블록의 지금 종류. 표 · 이미지 · 구분선은 바꿀 수 없어 null */
export function blockKindOf(node: Node): BlockKind | null {
  if (node.type === prdNodes.heading) {
    return HEADING_IDS[node.attrs.level as HeadingLevel];
  }
  return KIND_OF_TYPE[node.type.name] ?? null;
}

const LINE_BREAK = '\n';

/** 블록 안 글 줄들. 코드 블록은 줄바꿈마다, 목록 · 인용은 안의 글 블록마다 한 줄 */
function linesOf(node: Node): Fragment[] {
  if (node.type.spec.code) {
    return node.textContent
      .split(LINE_BREAK)
      .map((line) =>
        line ? Fragment.from(prdSchema.text(line)) : Fragment.empty,
      );
  }
  if (node.isTextblock) {
    return [node.content];
  }
  const lines: Fragment[] = [];
  node.forEach((child) => lines.push(...linesOf(child)));
  return lines;
}

function plainText(lines: readonly Fragment[]): string {
  return lines
    .map((line) => line.textBetween(0, line.size, LINE_BREAK, LINE_BREAK))
    .join(LINE_BREAK);
}

function paragraphs(lines: readonly Fragment[]): Node[] {
  return lines.map((line) => prdNodes.paragraph.create(null, line));
}

function list(type: NodeType) {
  return (lines: readonly Fragment[]): Node[] => [
    type.create(
      null,
      paragraphs(lines).map((paragraph) =>
        prdNodes.list_item.create(null, paragraph),
      ),
    ),
  ];
}

function headings(level: HeadingLevel, lines: readonly Fragment[]): Node[] {
  return lines.map((line) => prdNodes.heading.create({ level }, line));
}

function codeBlock(lines: readonly Fragment[]): Node[] {
  const text = plainText(lines);
  return [prdNodes.code_block.create(null, text ? prdSchema.text(text) : null)];
}

const BUILD: Readonly<
  Record<
    Exclude<BlockKind, HeadingKind>,
    (lines: readonly Fragment[]) => Node[]
  >
> = {
  [BlockId.Text]: paragraphs,
  [BlockId.BulletList]: list(prdNodes.bullet_list),
  [BlockId.OrderedList]: list(prdNodes.ordered_list),
  [BlockId.Quote]: (lines) => [
    prdNodes.blockquote.create(null, paragraphs(lines)),
  ],
  [BlockId.CodeBlock]: codeBlock,
};

function build(kind: BlockKind, lines: readonly Fragment[]): Node[] {
  const level = LEVEL_OF_KIND.get(kind);
  return level
    ? headings(level, lines)
    : BUILD[kind as keyof typeof BUILD](lines);
}

/** pos에 있는 맨 위 블록을 고른다(손잡이 누르기, PRD+6) */
export function selectBlock(pos: number): Command {
  return (state, dispatch) => {
    dispatch?.(state.tr.setSelection(NodeSelection.create(state.doc, pos)));
    return true;
  };
}

const BACKWARD = -1;

/** pos의 맨 위 블록을 kind로 바꾸고 커서를 그 끝에 둔다. 같은 종류면 커서만 옮긴다 */
export function changeBlockKind(pos: number, kind: BlockKind): Command {
  return (state, dispatch) => {
    const node = state.doc.nodeAt(pos);
    const current = node && blockKindOf(node);
    if (!node || !current) {
      return false;
    }
    const end = pos + node.nodeSize;
    const tr =
      current === kind
        ? state.tr
        : state.tr.replaceWith(pos, end, build(kind, linesOf(node)));
    const newEnd = tr.mapping.map(end);
    dispatch?.(
      tr
        .setSelection(Selection.near(tr.doc.resolve(newEnd), BACKWARD))
        .scrollIntoView(),
    );
    return true;
  };
}

/** pos의 맨 위 블록을 지운다. 마지막 하나면 빈 문단으로 바꾼다(절 본문은 블록이 하나 이상) */
export function deleteBlock(pos: number): Command {
  return (state, dispatch) => {
    const node = state.doc.nodeAt(pos);
    if (!node) {
      return false;
    }
    const end = pos + node.nodeSize;
    const tr =
      state.doc.childCount === 1
        ? state.tr.replaceWith(pos, end, prdNodes.paragraph.create())
        : state.tr.delete(pos, end);
    const at = Math.min(pos, tr.doc.content.size);
    dispatch?.(
      tr.setSelection(Selection.near(tr.doc.resolve(at))).scrollIntoView(),
    );
    return true;
  };
}

/** 맨 위 index번째 블록의 시작 위치. 없으면 null */
export function blockPosAt(doc: Node, index: number): number | null {
  if (index < 0 || index >= doc.childCount) {
    return null;
  }
  let pos = 0;
  for (let i = 0; i < index; i += 1) {
    pos += doc.child(i).nodeSize;
  }
  return pos;
}
