import { PrdMarkType, PrdNodeType } from '@polaris/schema';
import {
  type DOMOutputSpec,
  type MarkSpec,
  type MarkType,
  type Node,
  type NodeSpec,
  type NodeType,
  Schema,
} from 'prosemirror-model';

const N = PrdNodeType.enum;
const M = PrdMarkType.enum;

/** 제목 1~4(PRD-6) */
export type HeadingLevel = 1 | 2 | 3 | 4;

/** 문서 제목이 h2라 본문 제목 1은 h3부터 */
const HEADING_TAG: Readonly<Record<HeadingLevel, string>> = {
  1: 'h3',
  2: 'h4',
  3: 'h5',
  4: 'h6',
};

export const HEADING_LEVELS = Object.keys(HEADING_TAG).map(
  Number,
) as HeadingLevel[];

export const BLOCK_GROUP = 'block';
const INLINE = 'inline';
const LIST_ITEM_CONTENT = 'paragraph block*';

const blockNodes = {
  doc: { content: `${BLOCK_GROUP}+` },
  [N.paragraph]: {
    content: `${INLINE}*`,
    group: BLOCK_GROUP,
    parseDOM: [{ tag: 'p' }],
    toDOM: (): DOMOutputSpec => ['p', 0],
  },
  [N.heading]: {
    attrs: { level: { default: 1 } },
    content: `${INLINE}*`,
    group: BLOCK_GROUP,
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
    content: `${BLOCK_GROUP}+`,
    group: BLOCK_GROUP,
    defining: true,
    parseDOM: [{ tag: 'blockquote' }],
    toDOM: (): DOMOutputSpec => ['blockquote', 0],
  },
  [N.code_block]: {
    content: 'text*',
    marks: '',
    group: BLOCK_GROUP,
    code: true,
    defining: true,
    parseDOM: [{ tag: 'pre', preserveWhitespace: 'full' }],
    toDOM: (): DOMOutputSpec => ['pre', ['code', 0]],
  },
  [N.horizontal_rule]: {
    group: BLOCK_GROUP,
    parseDOM: [{ tag: 'hr' }],
    toDOM: (): DOMOutputSpec => ['hr'],
  },
  [N.bullet_list]: {
    content: `${N.list_item}+`,
    group: BLOCK_GROUP,
    parseDOM: [{ tag: 'ul' }],
    toDOM: (): DOMOutputSpec => ['ul', 0],
  },
  [N.ordered_list]: {
    content: `${N.list_item}+`,
    group: BLOCK_GROUP,
    parseDOM: [{ tag: 'ol' }],
    toDOM: (): DOMOutputSpec => ['ol', 0],
  },
  [N.list_item]: {
    content: LIST_ITEM_CONTENT,
    defining: true,
    parseDOM: [{ tag: 'li' }],
    toDOM: (): DOMOutputSpec => ['li', 0],
  },
} satisfies Record<string, NodeSpec>;

const inlineNodes = {
  text: { group: INLINE },
  [N.hard_break]: {
    inline: true,
    group: INLINE,
    selectable: false,
    parseDOM: [{ tag: 'br' }],
    toDOM: (): DOMOutputSpec => ['br'],
  },
} satisfies Record<string, NodeSpec>;

export type BlockNodeName = keyof typeof blockNodes | keyof typeof inlineNodes;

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

/**
 * 블록 편집기 스키마(PRD-6 · 7): 글 블록 · 목록 · 인용 · 코드 · 구분선과 글자 꾸밈.
 * 문서마다 더할 블록(PRD 이미지 · 표)은 extra로 받아 목록 항목 뒤에 둔다.
 * 노드 이름은 @polaris/schema PrdNodeType과 같다. 저장 검증이 같은 이름을 본다
 */
export function createBlockSchema<Extra extends string>(
  extra: Readonly<Record<Extra, NodeSpec>>,
): Schema<BlockNodeName | Extra, PrdMarkType> {
  return new Schema<BlockNodeName | Extra, PrdMarkType>({
    nodes: { ...blockNodes, ...extra, ...inlineNodes },
    marks,
  });
}

/** 더할 블록이 없는 기본 스키마 */
export const blockSchema = createBlockSchema({});

/** createBlockSchema로 만든 스키마는 언제나 블록 노드를 가진다 */
export function blockNodesOf(
  schema: Schema,
): Readonly<Record<BlockNodeName, NodeType>> {
  return schema.nodes as Record<BlockNodeName, NodeType>;
}

export function blockMarksOf(
  schema: Schema,
): Readonly<Record<PrdMarkType, MarkType>> {
  return schema.marks as Record<PrdMarkType, MarkType>;
}

/** 글자 없는 문단(빈 줄) */
export function isEmptyParagraph(node: Node | null | undefined): node is Node {
  return node?.type.name === N.paragraph && node.content.size === 0;
}
