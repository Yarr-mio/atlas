import type { PinPoint } from '@/editors/canvas/lib/comment-pins';

const NODE_SELECTOR = '.react-flow__node';
const NODE_ID_ATTRIBUTE = 'data-id';

/**
 * 화면 좌표의 맨 위 캔버스 노드 id. 노드가 없으면 null.
 * 핀 · 댓글 도구 덮개는 노드 밖이라 건너뛴다(노드 안 요소부터 찾는다)
 */
export function flowNodeAt(client: PinPoint): string | null {
  for (const element of document.elementsFromPoint(client.x, client.y)) {
    const id = element.closest(NODE_SELECTOR)?.getAttribute(NODE_ID_ATTRIBUTE);
    if (id) {
      return id;
    }
  }
  return null;
}
