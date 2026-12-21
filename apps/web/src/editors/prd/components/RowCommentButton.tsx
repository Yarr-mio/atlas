import { MessageSquare, MessageSquarePlus } from 'lucide-react';
import {
  ADD_COMMENT_LABEL,
  commentCountLabel,
  useBlockComments,
} from '@/editors/blocks';
import { cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const BUTTON = cx(
  'inline-flex h-7 items-center gap-1 rounded-control px-1.5 text-body-sm font-medium text-text hover:bg-surface-hover [&_svg]:size-4',
  FOCUS_RING,
);

/**
 * 요구사항 행 댓글(CM-1 표 행): 미해결 대화가 있으면 개수 버튼, 없으면 행에 마우스가 오를 때 댓글 아이콘.
 * 댓글 기능(BlockCommentsProvider) 밖이면 그리지 않는다
 */
export function RowCommentButton({ itemKey }: { itemKey: string }) {
  const comments = useBlockComments();
  if (!comments) {
    return null;
  }
  const count = comments.rowMarks.filter(
    (mark) => mark.itemKey === itemKey && mark.open,
  ).length;
  const label = count > 0 ? commentCountLabel(count) : ADD_COMMENT_LABEL;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => comments.openRow(itemKey)}
      className={cx(
        BUTTON,
        count > 0
          ? 'border border-border bg-surface'
          : 'text-icon opacity-0 group-focus-within:opacity-100 group-hover:opacity-100',
      )}
    >
      {count > 0 ? (
        <MessageSquare aria-hidden />
      ) : (
        <MessageSquarePlus aria-hidden />
      )}
      {count > 0 && count}
    </button>
  );
}
