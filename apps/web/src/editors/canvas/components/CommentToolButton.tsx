import { MessageSquarePlus } from 'lucide-react';
import { useCommentTool } from '@/editors/canvas/hooks/comment-tool';
import { IconButton } from '@/ui';

export const COMMENT_TOOL_LABEL = '댓글';

/** 도구 모음의 댓글 도구(C). 댓글 기능 밖이면 그리지 않는다 [흐름] */
export function CommentToolButton() {
  const tool = useCommentTool();
  if (!tool) {
    return null;
  }
  return (
    <IconButton
      variant="ghost"
      label={COMMENT_TOOL_LABEL}
      icon={<MessageSquarePlus />}
      selected={tool.active}
      onClick={() => tool.setActive(!tool.active)}
    />
  );
}
