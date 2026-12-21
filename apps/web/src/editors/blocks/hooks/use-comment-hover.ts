import type { EditorView } from 'prosemirror-view';
import { type MouseEvent, useState } from 'react';
import { commentBlockAt } from '@/editors/blocks/lib/comment-blocks';

export interface CommentHover {
  /** 마우스가 오른 댓글 블록 시작 위치 */
  hovered: number | null;
  onMouseMove: (event: MouseEvent<HTMLElement>) => void;
  onMouseLeave: () => void;
}

/** 댓글 아이콘을 띄울 블록(CM-1): 글 위에서 움직일 때만 바꾸고, 여백 버튼으로 옮겨도 남는다 */
export function useCommentHover(view: EditorView | null): CommentHover {
  const [hovered, setHovered] = useState<number | null>(null);
  return {
    hovered,
    onMouseMove: (event) => {
      if (
        !view ||
        !(event.target instanceof Element) ||
        !view.dom.contains(event.target)
      ) {
        return;
      }
      const hit = view.posAtCoords({
        left: event.clientX,
        top: event.clientY,
      });
      if (hit) {
        setHovered(commentBlockAt(view.state.doc, hit.pos));
      }
    },
    onMouseLeave: () => setHovered(null),
  };
}
