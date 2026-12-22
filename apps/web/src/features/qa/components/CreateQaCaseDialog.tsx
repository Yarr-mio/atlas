import type { Member } from '@polaris/schema';
import { type FormEvent, type KeyboardEvent, type RefObject } from 'react';
import { CreateQaCaseFields } from '@/features/qa/components/CreateQaCaseFields';
import { useCreateQaDialog } from '@/features/qa/hooks/use-create-qa-dialog';
import { useKeepDialogOnPopoverEsc } from '@/features/qa/hooks/use-keep-dialog-on-popover-esc';
import type { CreateQaCaseForm } from '@/features/qa/lib/create-input';
import { Button, Dialog } from '@/ui';

const FORM_ID = 'create-qa-case';
const ENTER = 'Enter';

export interface CreateQaCaseDialogProps {
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  members: readonly Member[];
  open: boolean;
  onClose: () => void;
}

function composingEnter(event: KeyboardEvent<HTMLFormElement>): boolean {
  return event.key === ENTER && event.nativeEvent.isComposing;
}

interface CreateFormProps {
  ws: string;
  projectKey: string;
  form: CreateQaCaseForm;
  members: readonly Member[];
  autoIds: readonly string[];
  tree: ReturnType<typeof useCreateQaDialog>['tree'];
  message: string | undefined;
  composingRef: RefObject<boolean>;
  onChange: (next: CreateQaCaseForm) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

function CreateForm({
  ws,
  projectKey,
  form,
  members,
  autoIds,
  tree,
  message,
  composingRef,
  onChange,
  onSubmit,
}: CreateFormProps) {
  return (
    <form
      id={FORM_ID}
      onSubmit={onSubmit}
      onCompositionStart={() => {
        composingRef.current = true;
      }}
      onCompositionEnd={() => {
        composingRef.current = false;
      }}
      onKeyDown={(event) => {
        if (
          composingEnter(event) ||
          (event.key === ENTER && composingRef.current)
        ) {
          event.preventDefault();
        }
      }}
    >
      <CreateQaCaseFields
        ws={ws}
        projectKey={projectKey}
        form={form}
        members={members}
        autoIds={autoIds}
        tree={tree}
        onChange={onChange}
      />
      {message && (
        <p role="alert" className="mt-3 text-body-sm text-text-danger">
          {message}
        </p>
      )}
    </form>
  );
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
      <CreateForm
        ws={ws}
        projectKey={projectKey}
        form={dialog.shown}
        members={members}
        autoIds={dialog.autoIds}
        tree={dialog.tree}
        message={dialog.message}
        composingRef={dialog.composingRef}
        onChange={dialog.changeForm}
        onSubmit={dialog.submit}
      />
    </Dialog>
  );
}
