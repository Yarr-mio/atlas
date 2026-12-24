import { Button, Dialog } from '@/ui';

export interface DeleteUsedDialogProps {
  /** `공용 스키마` · `에러 코드` */
  kind: string;
  name: string;
  /** 쓰는 곳 이름들 */
  users: readonly string[];
  onClose: () => void;
  onConfirm: () => void;
}

const SHOWN_USERS = 5;

/** 쓰는 곳이 있는 항목을 지울 때의 경고 */
export function DeleteUsedDialog({
  kind,
  name,
  users,
  onClose,
  onConfirm,
}: DeleteUsedDialogProps) {
  const rest = users.length - SHOWN_USERS;
  return (
    <Dialog
      open
      onClose={onClose}
      size="small"
      title={`${kind} 지우기`}
      description={`${name}: ${users.length}곳에서 쓰고 있습니다. 지우면 그 자리에서 빠집니다. ⌘Z로 되살릴 수 있습니다.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button variant="danger" onClick={onConfirm}>
            지우기
          </Button>
        </>
      }
    >
      <ul className="flex flex-col gap-1 font-mono text-body-sm text-text-secondary">
        {users.slice(0, SHOWN_USERS).map((user) => (
          <li key={user}>{user}</li>
        ))}
        {rest > 0 && <li>그 밖에 {rest}곳</li>}
      </ul>
    </Dialog>
  );
}
