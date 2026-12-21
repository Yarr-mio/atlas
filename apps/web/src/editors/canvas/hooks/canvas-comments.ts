import { createContext, type ReactNode, useContext } from 'react';
import type { PinRatio } from '@/editors/canvas/lib/comment-pins';

/** 캔버스에 단 미해결 대화 하나(핀 = 작성자 이니셜) */
export interface CanvasCommentPin extends PinRatio {
  threadId: string;
  /** 요소(캔버스 노드 id) */
  itemKey: string;
  /** 원댓글 작성자 이름 */
  author: string;
}

/** 창을 여는 자리: 있는 대화의 핀이거나(threadId) 새로 단 자리(null) */
export interface CanvasCommentSpot extends PinRatio {
  itemKey: string;
  threadId: string | null;
}

/**
 * 문서 댓글 기능(features/comments)이 캔버스에 주는 것(CM-1b · CM+1).
 * 캔버스는 핀 · 댓글 도구 덮개를 그리고, 창(panel)은 열린 자리 옆에 그린다
 */
export interface CanvasCommentsValue {
  pins: readonly CanvasCommentPin[];
  /** 창이 열린 자리. 없으면 null */
  focus: CanvasCommentSpot | null;
  open: (spot: CanvasCommentSpot) => void;
  /** 핀을 길게 눌러 옮겼다 */
  move: (threadId: string, spot: CanvasCommentSpot) => void;
  close: () => void;
  panel: ReactNode;
}

const CanvasCommentsContext = createContext<CanvasCommentsValue | null>(null);

export const CanvasCommentsProvider = CanvasCommentsContext.Provider;

/** 댓글 기능 밖(편집기 단독 테스트 등)이면 null: 핀 · 댓글 도구를 그리지 않는다 */
export function useCanvasComments(): CanvasCommentsValue | null {
  return useContext(CanvasCommentsContext);
}
