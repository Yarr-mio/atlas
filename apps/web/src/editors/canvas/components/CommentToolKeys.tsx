import type { RefObject } from 'react';
import { useCommentTool } from '@/editors/canvas/hooks/comment-tool';
import { useCommentToolKeys } from '@/editors/canvas/hooks/use-comment-tool-keys';

export interface CommentToolKeysProps {
  /** 키를 받을 캔버스 */
  scope: RefObject<Element | null>;
  /** 편집기가 댓글 도구를 쥐면(디자인 캔버스) 그 편집기 단축키가 받으므로 끈다 */
  enabled: boolean;
}

/** 캔버스가 쥔 댓글 도구의 단축키 C · Esc */
export function CommentToolKeys({ scope, enabled }: CommentToolKeysProps) {
  const tool = useCommentTool();
  useCommentToolKeys(enabled ? tool : null, scope);
  return null;
}
