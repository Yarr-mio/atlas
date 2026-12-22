import {
  QA_CASE_BUILD_MAX,
  QA_CASE_NAME_MAX,
  QA_CASE_REF_MAX,
  QaCaseScale,
  type Member,
} from '@polaris/schema';
import {
  type FormEvent,
  type KeyboardEvent,
  type RefObject,
  useRef,
  useState,
} from 'react';
import { AssigneeField } from '@/features/qa/components/AssigneeField';
import { useCreateQaCase } from '@/features/qa/hooks/use-create-qa-case';
import { useKeepDialogOnPopoverEsc } from '@/features/qa/hooks/use-keep-dialog-on-popover-esc';
import {
  canSubmitCreate,
  createQaCaseBody,
  type CreateQaCaseForm,
} from '@/features/qa/lib/create-input';
import { QA_SCALE_LABEL } from '@/features/qa/lib/labels';
import { errorMessage } from '@/shared/api-client';
import { Button, Dialog, Input, Select, type SelectOption } from '@/ui';

const FORM_ID = 'create-qa-case';
const ENTER = 'Enter';
const CREATE_FAILED = 'QA 건을 만들지 못했습니다.';
const EMPTY_FORM: CreateQaCaseForm = {
  name: '',
  target: '',
  branch: '',
  assigneeIds: [],
  dueOn: '',
  scale: QaCaseScale.enum.full,
  build: '',
};

const SCALE_OPTIONS: SelectOption<CreateQaCaseForm['scale']>[] = [
  { value: QaCaseScale.enum.full, label: QA_SCALE_LABEL.full },
  { value: QaCaseScale.enum.light, label: QA_SCALE_LABEL.light },
];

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

function CreateFields({
  form,
  members,
  onChange,
}: {
  form: CreateQaCaseForm;
  members: readonly Member[];
  onChange: (next: CreateQaCaseForm) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <Input
        label="이름"
        value={form.name}
        maxLength={QA_CASE_NAME_MAX}
        onChange={(event) =>
          onChange({ ...form, name: event.currentTarget.value })
        }
      />
      <Input
        label="테스트 대상"
        value={form.target}
        onChange={(event) =>
          onChange({ ...form, target: event.currentTarget.value })
        }
      />
      <Input
        label="개발 문서 · 브랜치"
        value={form.branch}
        maxLength={QA_CASE_REF_MAX}
        onChange={(event) =>
          onChange({ ...form, branch: event.currentTarget.value })
        }
      />
      <AssigneeField
        members={members}
        value={form.assigneeIds}
        onChange={(assigneeIds) => onChange({ ...form, assigneeIds })}
      />
      <CreateMetaFields form={form} onChange={onChange} />
    </div>
  );
}

function CreateMetaFields({
  form,
  onChange,
}: {
  form: CreateQaCaseForm;
  onChange: (next: CreateQaCaseForm) => void;
}) {
  return (
    <div className="flex flex-wrap gap-3">
      <Input
        label="마감"
        type="date"
        className="min-w-32 flex-1"
        value={form.dueOn}
        onChange={(event) =>
          onChange({ ...form, dueOn: event.currentTarget.value })
        }
      />
      <div className="min-w-32 flex-1">
        <Select
          label="규모"
          value={form.scale}
          options={SCALE_OPTIONS}
          onChange={(scale) => onChange({ ...form, scale })}
        />
      </div>
      <Input
        label="빌드"
        className="min-w-32 flex-1"
        value={form.build}
        maxLength={QA_CASE_BUILD_MAX}
        onChange={(event) =>
          onChange({ ...form, build: event.currentTarget.value })
        }
      />
    </div>
  );
}

interface CreateFormProps {
  form: CreateQaCaseForm;
  members: readonly Member[];
  message: string | undefined;
  composingRef: RefObject<boolean>;
  onChange: (next: CreateQaCaseForm) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

function CreateForm({
  form,
  members,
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
      <CreateFields form={form} members={members} onChange={onChange} />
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
  const [form, setForm] = useState<CreateQaCaseForm>(EMPTY_FORM);
  const [message, setMessage] = useState<string>();
  const composingRef = useRef(false);
  const create = useCreateQaCase(ws, projectKey, projectId);
  useKeepDialogOnPopoverEsc(open);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (composingRef.current || create.isPending || !canSubmitCreate(form)) {
      return;
    }
    setMessage(undefined);
    create.mutate(createQaCaseBody(form), {
      onSuccess: onClose,
      onError: (cause) => setMessage(errorMessage(cause, CREATE_FAILED)),
    });
  };
  const blocked = !canSubmitCreate(form) || create.isPending;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="새 QA 건"
      size="large"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button type="submit" form={FORM_ID} disabled={blocked}>
            만들기
          </Button>
        </>
      }
    >
      <CreateForm
        form={form}
        members={members}
        message={message}
        composingRef={composingRef}
        onChange={setForm}
        onSubmit={submit}
      />
    </Dialog>
  );
}
