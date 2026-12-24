import type { Member } from '@polaris/schema';
import { type FormEvent, useState } from 'react';
import { useDevDocOptions } from '@/features/issues/detail/hooks/use-dev-doc-options';
import { DocPicker } from '@/features/issues/progress/components/DocPicker';
import { usePostStatusUpdate } from '@/features/issues/progress/hooks/use-progress';
import {
  canSubmitHandoff,
  EMPTY_HANDOFF,
  type HandoffForm,
  handoffInput,
} from '@/features/issues/progress/lib/kinds';
import { deletedDocs } from '@/features/issues/progress/lib/related-docs';
import type { IssueTarget } from '@/features/issues/lib/links';
import { useMembers } from '@/features/workspace-settings';
import { errorMessage } from '@/shared/api-client';
import {
  Button,
  Dialog,
  Input,
  Select,
  type SelectOption,
  TextArea,
} from '@/ui';

const FORM_ID = 'issue-handoff';
const POST_FAILED = '인계를 남기지 못했습니다.';
const KEEP_ASSIGNEE = '';

export interface HandoffDialogProps {
  target: IssueTarget;
  open: boolean;
  onClose: () => void;
}

function assigneeOptions(members: readonly Member[]) {
  return [
    { value: KEEP_ASSIGNEE, label: '바꾸지 않음' },
    ...members.map(({ userId, name }) => ({ value: userId, label: name })),
  ];
}

function HandoffFields({
  docs,
  form,
  members,
  onChange,
}: {
  docs: readonly SelectOption<string>[];
  form: HandoffForm;
  members: readonly Member[];
  onChange: (next: HandoffForm) => void;
}) {
  const field = (key: 'next' | 'caution' | 'commitSha') => ({
    value: form[key],
    onChange: (event: { currentTarget: { value: string } }) =>
      onChange({ ...form, [key]: event.currentTarget.value }),
  });
  return (
    <div className="flex flex-col gap-3">
      <TextArea label="다음 할 일" rows={3} {...field('next')} />
      <Input label="주의점" {...field('caution')} />
      <div className="grid grid-cols-2 gap-3">
        <Input label="마지막 커밋" help="선택" {...field('commitSha')} />
        <DocPicker
          options={docs}
          value={form.docIds}
          onChange={(docIds) => onChange({ ...form, docIds })}
        />
      </div>
      <Select
        label="담당 바꾸기"
        value={form.assigneeId}
        options={assigneeOptions(members)}
        onChange={(assigneeId) => onChange({ ...form, assigneeId })}
      />
    </div>
  );
}

/** E05 인계: 다음 할 일(필수) · 주의점 · 마지막 커밋 · 관련 문서 · 담당 바꾸기. 점유를 풀고, 담당을 바꾸면 받은 사람에게 알린다 */
export function HandoffDialog(props: HandoffDialogProps) {
  const { target, open, onClose } = props;
  const [form, setForm] = useState<HandoffForm>(EMPTY_HANDOFF);
  const [message, setMessage] = useState<string>();
  const { data: members } = useMembers(target.ws);
  const post = usePostStatusUpdate(target);
  const docs = useDevDocOptions(target);
  const blocked =
    !canSubmitHandoff(form) ||
    deletedDocs(docs, form.docIds).length > 0 ||
    post.isPending;
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (blocked) {
      return;
    }
    post.mutate(handoffInput(form), {
      onSuccess: onClose,
      onError: (cause) => setMessage(errorMessage(cause, POST_FAILED)),
    });
  };
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="인계"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button type="submit" form={FORM_ID} disabled={blocked}>
            인계
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={submit}>
        <HandoffFields
          docs={docs}
          form={form}
          members={members?.items ?? []}
          onChange={setForm}
        />
        {message && (
          <p role="alert" className="mt-3 text-body-sm text-text-danger">
            {message}
          </p>
        )}
      </form>
    </Dialog>
  );
}
