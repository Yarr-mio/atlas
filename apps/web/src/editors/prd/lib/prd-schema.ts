import { PRD_IMAGE_NODE, PrdImageAlign, PrdNodeType } from '@polaris/schema';
import type {
  DOMOutputSpec,
  NodeSpec,
  NodeType,
  Schema,
} from 'prosemirror-model';
import { tableNodes } from 'prosemirror-tables';
import { BLOCK_GROUP, createBlockSchema } from '@/editors/blocks';

/** 이미지 노드 속성 이름(@polaris/schema PrdImage와 같다) */
export const ImageAttr = {
  AssetId: 'assetId',
  Width: 'width',
  Align: 'align',
} as const;

const IMAGE_ASSET_ATTR = 'data-asset-id';
const IMAGE_WIDTH_ATTR = 'data-width';
const IMAGE_ALIGN_ATTR = 'data-align';

type PrdOnlyNodeName =
  | typeof PRD_IMAGE_NODE
  | typeof PrdNodeType.enum.table
  | typeof PrdNodeType.enum.table_row
  | typeof PrdNodeType.enum.table_cell
  | typeof PrdNodeType.enum.table_header;

/** 블록 편집기 스키마에 PRD가 더하는 블록: 이미지(PRD-12) · 표(PRD+3). 장애 리포트 스키마도 쓴다 */
export const prdOnlyNodes: Record<PrdOnlyNodeName, NodeSpec> = {
  [PRD_IMAGE_NODE]: {
    attrs: {
      [ImageAttr.AssetId]: {},
      [ImageAttr.Width]: { default: null },
      [ImageAttr.Align]: { default: PrdImageAlign.enum.left },
    },
    group: BLOCK_GROUP,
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
    tableGroup: BLOCK_GROUP,
    cellContent: `${BLOCK_GROUP}+`,
    cellAttributes: {},
  }) as Record<Exclude<PrdOnlyNodeName, typeof PRD_IMAGE_NODE>, NodeSpec>),
};

/** PRD 본문 스키마(PRD-6 · 7 · 12 · PRD+3) */
export const prdSchema = createBlockSchema(prdOnlyNodes);

export const prdNodes = prdSchema.nodes;

/** prdOnlyNodes를 넣어 만든 스키마는 언제나 표 노드를 가짐 */
export function tableNodesOf(
  schema: Schema,
): Readonly<Record<PrdOnlyNodeName, NodeType>> {
  return schema.nodes as Record<PrdOnlyNodeName, NodeType>;
}
