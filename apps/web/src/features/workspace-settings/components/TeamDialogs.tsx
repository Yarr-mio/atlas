import { useCallback, useState } from 'react';
import { Toast } from '@/ui';
import { InviteDialog } from '@/features/workspace-settings/components/InviteDialog';
import { InviteLinkDialog } from '@/features/workspace-settings/components/InviteLinkDialog';
import { useToastMessage } from '@/features/workspace-settings/hooks/use-toast-message';

export const TeamDialog = { Invite: 'invite', Link: 'link' } as const;
export type TeamDialog = (typeof TeamDialog)[keyof typeof TeamDialog];

/**
 * 지금 열린 팀 창 하나.
 * <dialog>는 닫힌 뒤 close 이벤트를 늦게 보내므로, 열린 창이 자기 자신일 때만 닫는다(H04 → K04 전환)
 */
export function useTeamDialog() {
  const [open, setOpen] = useState<TeamDialog | null>(null);
  const show = useCallback((dialog: TeamDialog) => setOpen(dialog), []);
  const close = useCallback(
    (dialog: TeamDialog) =>
      setOpen((current) => (current === dialog ? null : current)),
    [],
  );
  return { open, show, close };
}

export type TeamDialogState = ReturnType<typeof useTeamDialog>;

const sentMessage = (count: number) => `${count}명에게 초대를 보냈습니다.`;

export interface TeamDialogsProps {
  ws: string;
  dialog: TeamDialogState;
  onChanged: () => void;
}

/** H04 팀 초대 · K04 초대 링크 · 보낸 뒤 완료 Toast */
export function TeamDialogs({ ws, dialog, onChanged }: TeamDialogsProps) {
  const toast = useToastMessage();

  return (
    <>
      <InviteDialog
        ws={ws}
        open={dialog.open === TeamDialog.Invite}
        onClose={() => dialog.close(TeamDialog.Invite)}
        onSent={(count) => {
          dialog.close(TeamDialog.Invite);
          toast.show(sentMessage(count));
          onChanged();
        }}
        onCreateLink={() => dialog.show(TeamDialog.Link)}
      />
      <InviteLinkDialog
        ws={ws}
        open={dialog.open === TeamDialog.Link}
        onClose={() => dialog.close(TeamDialog.Link)}
        onChanged={onChanged}
      />
      {toast.message && (
        <Toast className="fixed bottom-6 left-1/2 -translate-x-1/2">
          {toast.message}
        </Toast>
      )}
    </>
  );
}
