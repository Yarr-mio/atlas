import { createContext, useContext } from 'react';

/** 댓글 도구(C, CM-1b): 켜면 요소를 눌러 그 자리에 새 대화를 연다 */
export interface CanvasCommentTool {
  active: boolean;
  setActive: (active: boolean) => void;
}

const CommentToolContext = createContext<CanvasCommentTool | null>(null);

export const CommentToolProvider = CommentToolContext.Provider;

/** 공통 캔버스 안에서만 있다 */
export function useCommentTool(): CanvasCommentTool | null {
  return useContext(CommentToolContext);
}
