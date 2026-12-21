import { useMemo, useState } from 'react';
import { useCanvasComments } from '@/editors/canvas/hooks/canvas-comments';
import type { CanvasCommentTool } from '@/editors/canvas/hooks/comment-tool';
import { useCommentToolKeys } from '@/editors/canvas/hooks/use-comment-tool-keys';

/**
 * 공통 캔버스의 댓글 도구 상태. 편집기가 자기 도구로 쥐면(controlled, 디자인 캔버스) 그것을 쓰고,
 * 아니면 캔버스가 쥐고 단축키 C · Esc를 받는다. 댓글 기능 밖이면 null
 */
export function useCanvasCommentTool(
  controlled: CanvasCommentTool | undefined,
): CanvasCommentTool | null {
  const comments = useCanvasComments();
  const [active, setActive] = useState(false);
  const own = useMemo(() => ({ active, setActive }), [active]);
  const tool = comments ? (controlled ?? own) : null;
  useCommentToolKeys(controlled ? null : tool);
  return tool;
}
