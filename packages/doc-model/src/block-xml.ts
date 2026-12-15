import type { PrdNode } from '@polaris/schema';
import * as Y from 'yjs';

type XmlChild = Y.XmlElement | Y.XmlText;
type TextOp = { insert: string; attributes?: object };

/** y-prosemirror는 숫자 속성(제목 level)을 그대로 둔다. Yjs 타입은 조각에 넣을 요소의 속성을 글자로만 받는다 */
function setAttributes(element: Y.XmlElement, attrs: Record<string, unknown>) {
  for (const [key, value] of Object.entries(attrs)) {
    if (typeof value === 'string' || typeof value === 'number') {
      element.setAttribute(key, value as string);
    }
  }
}

/** 이어진 글자 조각은 y-prosemirror처럼 XmlText 하나에 꾸밈별로 넣는다 */
function childrenOf(nodes: readonly PrdNode[]): XmlChild[] {
  const children: XmlChild[] = [];
  let run: TextOp[] = [];
  const flush = () => {
    if (run.length > 0) {
      const text = new Y.XmlText();
      text.applyDelta(run);
      children.push(text);
      run = [];
    }
  };
  for (const node of nodes) {
    if ('text' in node) {
      run.push(
        node.marks
          ? { insert: node.text, attributes: node.marks }
          : { insert: node.text },
      );
      continue;
    }
    flush();
    const element = new Y.XmlElement(node.type);
    if ('attrs' in node && node.attrs) {
      setAttributes(element, node.attrs);
    }
    if ('content' in node) {
      element.insert(0, childrenOf(node.content));
    }
    children.push(element);
  }
  flush();
  return children;
}

/** 블록 JSON(prdBodyJson 모양) → 새 Y.XmlFragment. 편집 엔진(y-prosemirror)이 그대로 붙는다 */
export function fragmentOfBlocks(nodes: readonly PrdNode[]): Y.XmlFragment {
  const fragment = new Y.XmlFragment();
  fragment.insert(0, childrenOf(nodes));
  return fragment;
}
