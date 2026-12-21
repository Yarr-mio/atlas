import { useCommentsSlot } from '@/features/dev-docs/panel/hooks/dev-doc-panel';

/**
 * 댓글 탭(W11-07 I01): 칸만 둔다. 대화 목록 · 입력은 본문(버전) 쪽 댓글 기능이 이 칸에 portal로 그린다
 * (고른 대화 · 고른 글 상태가 편집기 곁에 있어야 해서). 다른 탭을 골라도 칸은 남는다(keepMounted)
 */
export function CommentsTab() {
  const slot = useCommentsSlot();
  return <div ref={slot?.ref} className="flex min-h-full flex-col" />;
}
