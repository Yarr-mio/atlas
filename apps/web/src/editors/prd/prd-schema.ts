import {
  PRD_IMAGE_NODE,
  PrdImageAlign,
  PrdMarkType,
  PrdNodeType,
} from '@polaris/schema';
import {
  type DOMOutputSpec,
  type MarkSpec,
  type Node,
  type NodeSpec,
  Schema,
} from 'prosemirror-model';
import { tableNodes } from 'prosemirror-tables';

const N = PrdNodeType.enum;
const M = PrdMarkType.enum;

/** 제목 1~4(PRD-6) */
export type HeadingLevel = 1 | 2 | 3 | 4;

/** 절 제목이 h2라 본문 제목 1은 h3부터 */
const HEADING_TAG: Readonly<Record<HeadingLevel, string>> = {
  1: 'h3',
  2: 'h4',
  3: 'h5',
  4: 'h6',
};

export const HEADING_LEVELS = Object.keys(HEADING_TAG).map(
  Number,
) as HeadingLevel[];

/** 이미지 노드 속성 이름(@polaris/schema PrdImage와 같다) */
export const ImageAttr = {
  AssetId: 'assetId',
  Width: 'width',
  Align: 'align',
} as const;

const IMAGE_ASSET_ATTR = 'data-asset-id';
const IMAGE_WIDTH_ATTR = 'data-width';
const IMAGE_ALIGN_ATTR = 'data-align';

const BLOCK = 'block';
const INLINE = 'inline';
const LIST_ITEM_CONTENT = 'paragraph block*';

type NodeName = PrdNodeType | typeof PRD_IMAGE_NODE | 'doc' | 'text';

/** 노드 이름은 @polaris/schema PrdNodeType과 같다. 저장 검증이 같은 이름을 본다 */
const nodes: Record<NodeName, NodeSpec> = {
  doc: { content: `${BLOCK}+` },
  [N.paragraph]: {
    content: `${INLINE}*`,
    group: BLOCK,
    parseDOM: [{ tag: 'p' }],
    toDOM: (): DOMOutputSpec => ['p', 0],
  },
  [N.heading]: {
    attrs: { level: { default: 1 } },
    content: `${INLINE}*`,
    group: BLOCK,
    defining: true,
    parseDOM: HEADING_LEVELS.map((level) => ({
      tag: HEADING_TAG[level],
      attrs: { level },
    })),
    toDOM: (node): DOMOutputSpec => [
      HEADING_TAG[node.attrs.level as HeadingLevel],
      0,
    ],
  },
  [N.blockquote]: {
    content: `${BLOCK}+`,
    group: BLOCK,
    defining: true,
    parseDOM: [{ tag: 'blockquote' }],
    toDOM: (): DOMOutputSpec => ['blockquote', 0],
  },
  [N.code_block]: {
    content: 'text*',
    marks: '',
    group: BLOCK,
    code: true,
    defining: true,
    parseDOM: [{ tag: 'pre', preserveWhitespace: 'full' }],
    toDOM: (): DOMOutputSpec => ['pre', ['code', 0]],
  },
  [N.horizontal_rule]: {
    group: BLOCK,
    parseDOM: [{ tag: 'hr' }],
    toDOM: (): DOMOutputSpec => ['hr'],
  },
  [N.bullet_list]: {
    content: `${N.list_item}+`,
    group: BLOCK,
    parseDOM: [{ tag: 'ul' }],
    toDOM: (): DOMOutputSpec => ['ul', 0],
  },
  [N.ordered_list]: {
    content: `${N.list_item}+`,
    group: BLOCK,
    parseDOM: [{ tag: 'ol' }],
    toDOM: (): DOMOutputSpec => ['ol', 0],
  },
  [N.list_item]: {
    content: LIST_ITEM_CONTENT,
    defining: true,
    parseDOM: [{ tag: 'li' }],
    toDOM: (): DOMOutputSpec => ['li', 0],
  },
  [PRD_IMAGE_NODE]: {
    attrs: {
      [ImageAttr.AssetId]: {},
      [ImageAttr.Width]: { default: null },
      [ImageAttr.Align]: { default: PrdImageAlign.enum.left },
    },
    group: BLOCK,
    draggable: true,
    atom: true,
    selectable: true,
    // 화면은 image-view가 그린다. 이 모양은 복사 · 붙여넣기에만 쓴다(외부 <img>는 받지 않는다)
    parseDOM: [
      {
        tag: `figure[${IMAGE_ASSET_ATTR}]`,
        getAttrs: (dom) => ({
          [ImageAttr.AssetId]: dom.getAttribute(IMAGE_ASSET_ATTR),
          [ImageAttr.Width]: Number(dom.getAttribute(IMAGE_WIDTH_ATTR)) || null,
          [ImageAttr.Align]:
            dom.getAttribute(IMAGE_ALIGN_ATTR) ?? PrdImageAlign.enum.left,
        }),
      },
    ],
    toDOM: (node): DOMOutputSpec => [
      'figure',
      {
        [IMAGE_ASSET_ATTR]: String(node.attrs[ImageAttr.AssetId]),
        [IMAGE_WIDTH_ATTR]: String(node.attrs[ImageAttr.Width] ?? ''),
        [IMAGE_ALIGN_ATTR]: String(node.attrs[ImageAttr.Align]),
      },
    ],
  },
  ...(tableNodes({
    tableGroup: BLOCK,
    cellContent: `${BLOCK}+`,
    cellAttributes: {},
  }) as Record<
    | typeof N.table
    | typeof N.table_row
    | typeof N.table_cell
    | typeof N.table_header,
    NodeSpec
  >),
  text: { group: INLINE },
  [N.hard_break]: {
    inline: true,
    group: INLINE,
    selectable: false,
    parseDOM: [{ tag: 'br' }],
    toDOM: (): DOMOutputSpec => ['br'],
  },
};

const marks: Record<PrdMarkType, MarkSpec> = {
  [M.strong]: {
    parseDOM: [{ tag: 'strong' }, { tag: 'b' }],
    toDOM: (): DOMOutputSpec => ['strong', 0],
  },
  [M.em]: {
    parseDOM: [{ tag: 'em' }, { tag: 'i' }],
    toDOM: (): DOMOutputSpec => ['em', 0],
  },
  [M.strike]: {
    parseDOM: [{ tag: 's' }, { tag: 'del' }],
    toDOM: (): DOMOutputSpec => ['s', 0],
  },
  [M.code]: {
    parseDOM: [{ tag: 'code' }],
    toDOM: (): DOMOutputSpec => ['code', 0],
  },
};

/** PRD 본문 스키마(PRD-6 · 7 · 12 · PRD+3) */
export const prdSchema = new Schema<NodeName, PrdMarkType>({ nodes, marks });

export const prdNodes = prdSchema.nodes;
export const prdMarks = prdSchema.marks;

/** 글자 없는 문단(빈 줄) */
export function isEmptyParagraph(node: Node | null | undefined): node is Node {
  return node?.type === prdNodes.paragraph && node.content.size === 0;
}
