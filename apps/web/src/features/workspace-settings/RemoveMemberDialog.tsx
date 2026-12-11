import type { Member } from '@polaris/schema';
import { Button, Dialog } from '@/ui';

export interface RemoveMemberDialogProps {
  /** 내보낼 멤버. 없으면 닫혀 있다 */
  member: Member | undefined;
  busy: boolean;
  error?: string;
  onCancel: () => void;
  onConfirm: (member: Member) => void;
}

/** 멤버 내보내기 확인 창(프로젝트 삭제 확인 창 F08과 같은 방식) */
export function RemoveMemberDialog({
  member,
  busy,
  error,
  onCancel,
  onConfirm,
}: RemoveMemberDialogProps) {
  return (
    <Dialog
      open={member !== undefined}
      onClose={onCancel}
      title={`${member?.name ?? ''}님을 팀에서 내보낼까요?`}
      description="내보내면 이 팀의 프로젝트와 문서를 볼 수 없습니다. 다시 들어오려면 새로 초대해야 합니다."
      footer={
        <>
          <Button variant="secondary" onClick={onCancel}>
            취소
          </Button>
          <Button
            variant="danger"
            disabled={busy || !member}
            onClick={() => member && onConfirm(member)}
          >
            내보내기
          </Button>
        </>
      }
    >
      {error && (
        <p role="alert" className="text-body-sm text-text-danger">
          {error}
        </p>
      )}
    </Dialog>
  );
}
