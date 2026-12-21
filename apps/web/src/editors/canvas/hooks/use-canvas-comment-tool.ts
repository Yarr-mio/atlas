import { useMemo, useState } from 'react';
import { useCanvasComments } from '@/editors/canvas/comments/hooks/canvas-comments';
import type { CanvasCommentTool } from '@/editors/canvas/hooks/comment-tool';

/**
 * 공통 캔버스의 댓글 도구 상태. 편집기가 자기 도구로 쥐면(controlled, 디자인 캔버스) 그것을 쓰고,
 * 아니면 캔버스가 쥔다(단축키는 CommentToolKeys). 댓글 기능 밖이면 null
 */
export function useCanvasCommentTool(
  controlled: CanvasCommentTool | undefined,
): CanvasCommentTool | null {
  const comments = useCanvasComments();
  const [active, setActive] = useState(false);
  const own = useMemo(() => ({ active, setActive }), [active]);
  return comments ? (controlled ?? own) : null;
}
