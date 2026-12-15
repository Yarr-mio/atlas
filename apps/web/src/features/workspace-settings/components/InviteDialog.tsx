import type { InviteRole } from '@polaris/schema';
import { Link2 } from 'lucide-react';
import { useState } from 'react';
import { Button, Dialog } from '@/ui';
import { workspaceApi } from '@/features/workspace-settings/api/api';
import { EmailChipsInput } from '@/features/workspace-settings/components/EmailChipsInput';
import { RoleSelect } from '@/features/workspace-settings/components/RoleSelect';
import { useAction } from '@/shared/use-action';

export interface InviteDialogProps {
  ws: string;
  open: boolean;
  onClose: () => void;
  /** 보낸 주소 수 */
  onSent: (count: number) => void;
  onCreateLink: () => void;
}

const DEFAULT_ROLE: InviteRole = 'member';

/** H04 팀에 초대: 이메일 여러 개 + 역할. 왼쪽 아래에서 초대 링크(K04)로 */
export function InviteDialog({
  ws,
  open,
  onClose,
  onSent,
  onCreateLink,
}: InviteDialogProps) {
  const [emails, setEmails] = useState<string[]>([]);
  const [role, setRole] = useState<InviteRole>(DEFAULT_ROLE);
  const action = useAction(() => {
    setEmails([]);
    onSent(emails.length);
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="팀에 초대"
      footer={
        <>
          <Button
            variant="ghost"
            leadingIcon={<Link2 aria-hidden />}
            className="mr-auto"
            onClick={onCreateLink}
          >
            초대 링크 만들기…
          </Button>
          <Button
            disabled={emails.length === 0 || action.busy}
            onClick={() =>
              void action.run(() =>
                workspaceApi.inviteEmails(ws, { emails, role }),
              )
            }
          >
            초대 보내기
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <EmailChipsInput emails={emails} onChange={setEmails} />
        <RoleSelect value={role} onChange={setRole} />
        {action.message && (
          <p role="alert" className="text-body-sm text-text-danger">
            {action.message}
          </p>
        )}
      </div>
    </Dialog>
  );
}
