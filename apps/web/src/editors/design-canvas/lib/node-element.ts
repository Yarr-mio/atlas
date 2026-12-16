/** 캔버스에 그려진 노드 요소(React Flow) */
export const NODE_SELECTOR = '.react-flow__node';
const NODE_ID_ATTRIBUTE = 'data-id';

/** 이 요소를 품은 노드의 id. 노드 밖이면 null */
export function nodeIdOf(element: Element): string | null {
  return (
    element.closest(NODE_SELECTOR)?.getAttribute(NODE_ID_ATTRIBUTE) ?? null
  );
}
