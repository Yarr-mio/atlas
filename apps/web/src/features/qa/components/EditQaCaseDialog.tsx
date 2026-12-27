import type { QaCase } from '@polaris/schema';
import { QaDialog } from '@/features/qa/components/QaDialog';
import { QaCaseForm } from '@/features/qa/components/QaCaseForm';
import { useEditQaDialog } from '@/features/qa/hooks/use-edit-qa-dialog';
import { useKeepDialogOnPopoverEsc } from '@/features/qa/hooks/use-keep-dialog-on-popover-esc';
import { useMembers } from '@/features/workspace-settings';
import { Button } from '@/ui';

const FORM_ID = 'edit-qa-case';

export interface EditQaCaseDialogProps {
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  item: QaCase;
  onClose: () => void;
}

/** 새 QA 건과 같은 칸을 쓰는 수정 창 */
export function EditQaCaseDialog({
  ws,
  projectKey,
  projectId,
  item,
  onClose,
}: EditQaCaseDialogProps) {
  const members = useMembers(ws).data?.items ?? [];
  const dialog = useEditQaDialog({ ws, projectKey, projectId, item, onClose });
  useKeepDialogOnPopoverEsc(true);

  return (
    <QaDialog
      open
      onClose={onClose}
      title="QA 건 수정"
      size="default"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button type="submit" form={FORM_ID} disabled={dialog.blocked}>
            저장
          </Button>
        </>
      }
    >
      <QaCaseForm
        id={FORM_ID}
        ws={ws}
        projectKey={projectKey}
        form={dialog.form}
        members={members}
        autoIds={[]}
        tree={dialog.tree}
        message={dialog.message}
        onChange={dialog.changeForm}
        onSubmit={dialog.submit}
      />
    </QaDialog>
  );
}
