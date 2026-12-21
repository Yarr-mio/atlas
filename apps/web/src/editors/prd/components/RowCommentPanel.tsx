import { useBlockComments } from '@/editors/blocks';

export interface RowCommentPanelProps {
  rowId: string;
  /** 표의 칸 수(한 줄을 다 쓴다) */
  columns: number;
}

/**
 * 창이 열린 요구사항 행 바로 아래 줄에 댓글 창(C16). 표가 넘침을 잘라 행 옆이 아니라 아래에 둔다.
 * 그 행의 창이 열려 있지 않으면 그리지 않는다
 */
export function RowCommentPanel({ rowId, columns }: RowCommentPanelProps) {
  const comments = useBlockComments();
  if (comments?.focusRow !== rowId) {
    return null;
  }
  return (
    <tr className="relative z-comment-panel bg-surface">
      <td colSpan={columns} className="p-2">
        <div className="flex justify-end">{comments.panel}</div>
      </td>
    </tr>
  );
}
