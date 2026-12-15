import type { PrdNode } from '@polaris/schema';
import { DOMSerializer, Node } from 'prosemirror-model';
import { blockSchema } from '@/editors/blocks';

const DOC_NODE = 'doc';

/** 블록 JSON(prdBodyJson 모양: 꾸밈은 이름 → 속성) → ProseMirror JSON(꾸밈은 배열) */
function proseMirrorJson(node: PrdNode): Record<string, unknown> {
  if ('text' in node) {
    return {
      type: node.type,
      text: node.text,
      marks: Object.entries(node.marks ?? {}).map(([type, attrs]) => ({
        type,
        attrs,
      })),
    };
  }
  return {
    type: node.type,
    attrs: node.attrs,
    ...('content' in node
      ? { content: node.content.map(proseMirrorJson) }
      : {}),
  };
}

const serializer = DOMSerializer.fromSchema(blockSchema);

/** 셀 블록을 편집기와 같은 DOM으로 그린다. 스키마에 맞지 않는 본문이면 null */
export function cellBlocksDom(
  blocks: readonly PrdNode[],
): HTMLElement | DocumentFragment | null {
  try {
    const doc = Node.fromJSON(blockSchema, {
      type: DOC_NODE,
      content: blocks.map(proseMirrorJson),
    });
    return serializer.serializeFragment(doc.content);
  } catch {
    return null;
  }
}
