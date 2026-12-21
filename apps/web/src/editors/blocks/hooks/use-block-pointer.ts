import type { EditorState } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import type { FocusEvent, MouseEvent } from 'react';
import {
  type BlockHandle,
  useBlockHandle,
} from '@/editors/blocks/hooks/use-block-handle';
import { useCommentHover } from '@/editors/blocks/hooks/use-comment-hover';

export interface BlockPointerEvents {
  onMouseMove: (event: MouseEvent<HTMLElement>) => void;
  onMouseLeave: () => void;
  onFocus?: () => void;
  onBlur?: (event: FocusEvent<HTMLElement>) => void;
}

export interface BlockPointer {
  blockHandle: BlockHandle;
  /** 댓글 아이콘을 띄울 블록 시작 위치 */
  hovered: number | null;
  /** 편집기를 감싼 요소에 단다 */
  events: BlockPointerEvents;
}

/** 감싼 요소의 마우스 · 포커스를 블록 손잡이(handle일 때만)와 댓글 여백이 함께 쓴다 */
export function useBlockPointer(
  view: EditorView | null,
  state: EditorState | null,
  handle: boolean,
): BlockPointer {
  const blockHandle = useBlockHandle(view, state);
  const hover = useCommentHover(view);
  const handleEvents = handle ? blockHandle.events : null;
  return {
    blockHandle,
    hovered: hover.hovered,
    events: {
      ...(handleEvents && {
        onFocus: handleEvents.onFocus,
        onBlur: handleEvents.onBlur,
      }),
      onMouseMove: (event) => {
        handleEvents?.onMouseMove(event);
        hover.onMouseMove(event);
      },
      onMouseLeave: () => {
        handleEvents?.onMouseLeave();
        hover.onMouseLeave();
      },
    },
  };
}
