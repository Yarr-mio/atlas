import type { Member } from '@polaris/schema';
import { QaCaseForm } from '@/features/qa/components/QaCaseForm';
import { useCreateQaDialog } from '@/features/qa/hooks/use-create-qa-dialog';
import { useKeepDialogOnPopoverEsc } from '@/features/qa/hooks/use-keep-dialog-on-popover-esc';
import { Button, Dialog } from '@/ui';

const FORM_ID = 'create-qa-case';

export interface CreateQaCaseDialogProps {
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  members: readonly Member[];
  open: boolean;
  onClose: () => void;
}

/** L02 새 QA 건 */
export function CreateQaCaseDialog({
  ws,
  projectKey,
  projectId,
  members,
  open,
  onClose,
}: CreateQaCaseDialogProps) {
  const dialog = useCreateQaDialog(ws, projectKey, projectId, onClose);
  useKeepDialogOnPopoverEsc(open);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="새 QA 건"
      size="default"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button type="submit" form={FORM_ID} disabled={dialog.blocked}>
            만들기
          </Button>
        </>
      }
    >
      <QaCaseForm
        id={FORM_ID}
        ws={ws}
        projectKey={projectKey}
        form={dialog.shown}
        members={members}
        autoIds={dialog.autoIds}
        tree={dialog.tree}
        message={dialog.message}
        onChange={dialog.changeForm}
        onSubmit={dialog.submit}
      />
    </Dialog>
  );
}
