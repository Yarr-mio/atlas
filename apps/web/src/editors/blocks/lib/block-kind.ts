import { PrdNodeType } from '@polaris/schema';
import { Fragment, type Node, type Schema } from 'prosemirror-model';
import { type Command, NodeSelection, Selection } from 'prosemirror-state';
import { BlockId, HEADING_IDS } from '@/editors/blocks/lib/block-menu';
import {
  blockNodesOf,
  HEADING_LEVELS,
  type HeadingLevel,
} from '@/editors/blocks/lib/block-schema';

const N = PrdNodeType.enum;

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
  [N.paragraph]: BlockId.Text,
  [N.bullet_list]: BlockId.BulletList,
  [N.ordered_list]: BlockId.OrderedList,
  [N.blockquote]: BlockId.Quote,
  [N.code_block]: BlockId.CodeBlock,
};

/** 맨 위 블록의 지금 종류. 표 · 이미지 · 구분선은 바꿀 수 없어 null */
export function blockKindOf(node: Node): BlockKind | null {
  if (node.type.name === N.heading) {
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
        line ? Fragment.from(node.type.schema.text(line)) : Fragment.empty,
      );
  }
  if (node.isTextblock) {
    return [node.content];
  }
  const lines: Fragment[] = [];
  node.forEach((child) => lines.push(...linesOf(child)));
  return lines;
}

/** 칸처럼 글이 있는 노드는 그 글, 나머지는 줄바꿈 */
function leafText(node: Node): string {
  return node.type.spec.leafText?.(node) ?? LINE_BREAK;
}

function plainText(lines: readonly Fragment[]): string {
  return lines
    .map((line) => line.textBetween(0, line.size, LINE_BREAK, leafText))
    .join(LINE_BREAK);
}

type Build = (schema: Schema, lines: readonly Fragment[]) => Node[];

const paragraphs: Build = (schema, lines) =>
  lines.map((line) => blockNodesOf(schema).paragraph.create(null, line));

function list(name: typeof N.bullet_list | typeof N.ordered_list): Build {
  return (schema, lines) => {
    const nodes = blockNodesOf(schema);
    return [
      nodes[name].create(
        null,
        paragraphs(schema, lines).map((paragraph) =>
          nodes.list_item.create(null, paragraph),
        ),
      ),
    ];
  };
}

function headings(
  schema: Schema,
  level: HeadingLevel,
  lines: readonly Fragment[],
): Node[] {
  return lines.map((line) =>
    blockNodesOf(schema).heading.create({ level }, line),
  );
}

const codeBlock: Build = (schema, lines) => {
  const text = plainText(lines);
  return [
    blockNodesOf(schema).code_block.create(
      null,
      text ? schema.text(text) : null,
    ),
  ];
};

const BUILD: Readonly<Record<Exclude<BlockKind, HeadingKind>, Build>> = {
  [BlockId.Text]: paragraphs,
  [BlockId.BulletList]: list(N.bullet_list),
  [BlockId.OrderedList]: list(N.ordered_list),
  [BlockId.Quote]: (schema, lines) => [
    blockNodesOf(schema).blockquote.create(null, paragraphs(schema, lines)),
  ],
  [BlockId.CodeBlock]: codeBlock,
};

function build(
  schema: Schema,
  kind: BlockKind,
  lines: readonly Fragment[],
): Node[] {
  const level = LEVEL_OF_KIND.get(kind);
  return level
    ? headings(schema, level, lines)
    : BUILD[kind as keyof typeof BUILD](schema, lines);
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
        : state.tr.replaceWith(
            pos,
            end,
            build(state.schema, kind, linesOf(node)),
          );
    const newEnd = tr.mapping.map(end);
    dispatch?.(
      tr
        .setSelection(Selection.near(tr.doc.resolve(newEnd), BACKWARD))
        .scrollIntoView(),
    );
    return true;
  };
}

/** pos의 맨 위 블록을 지운다. 마지막 하나면 빈 문단으로 바꾼다(본문은 블록이 하나 이상) */
export function deleteBlock(pos: number): Command {
  return (state, dispatch) => {
    const node = state.doc.nodeAt(pos);
    if (!node) {
      return false;
    }
    const end = pos + node.nodeSize;
    const tr =
      state.doc.childCount === 1
        ? state.tr.replaceWith(
            pos,
            end,
            blockNodesOf(state.schema).paragraph.create(),
          )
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
