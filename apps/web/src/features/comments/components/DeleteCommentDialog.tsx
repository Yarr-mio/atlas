import { Button, Dialog } from '@/ui';

const ROOT_TITLE = '이 댓글과 답글을 모두 삭제할까요?';
const REPLY_TITLE = '이 답글을 삭제할까요?';

export interface DeleteCommentDialogProps {
  open: boolean;
  /** 원댓글이면 답글까지 지운다 */
  root: boolean;
  busy: boolean;
  /** 창 제목을 바꿀 때(답글이 없는 이슈 댓글) */
  title?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** 댓글 삭제 확인(CM-4) */
export function DeleteCommentDialog({
  open,
  root,
  busy,
  title,
  onConfirm,
  onCancel,
}: DeleteCommentDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onCancel}
      size="small"
      title={title ?? (root ? ROOT_TITLE : REPLY_TITLE)}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel}>
            취소
          </Button>
          <Button variant="danger" disabled={busy} onClick={onConfirm}>
            삭제
          </Button>
        </>
      }
    />
  );
}
