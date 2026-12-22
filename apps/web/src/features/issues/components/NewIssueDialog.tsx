import { type FormEvent, useRef, useState } from 'react';
import { NewIssueFields } from '@/features/issues/components/NewIssueFields';
import {
  useCreateIssue,
  useLabels,
  useParentOptions,
} from '@/features/issues/hooks/use-issues';
import {
  canSubmitIssue,
  createIssueBody,
  EMPTY_ISSUE_FORM,
  type NewIssueForm,
} from '@/features/issues/lib/new-issue-form';
import { useMembers } from '@/features/workspace-settings';
import { errorMessage } from '@/shared/api-client';
import { Button, Dialog } from '@/ui';

const FORM_ID = 'new-issue';
const CREATE_FAILED = '이슈를 만들지 못했습니다.';

export interface NewIssueDialogProps {
  ws: string;
  projectKey: string;
  open: boolean;
  onClose: () => void;
  /** 만든 이슈 키(`ATLAS-21`). 그 이슈로 간다 */
  onCreated: (issueKey: string) => void;
  /** 하위 이슈 만들기(E04): 처음부터 고른 상위 이슈 번호 */
  parentNumber?: number;
}

function useNewIssueForm({
  ws,
  projectKey,
  onCreated,
  parentNumber,
}: NewIssueDialogProps) {
  const [form, setForm] = useState<NewIssueForm>(() =>
    parentNumber === undefined
      ? EMPTY_ISSUE_FORM
      : { ...EMPTY_ISSUE_FORM, parentNumber: String(parentNumber) },
  );
  const [message, setMessage] = useState<string>();
  const composingRef = useRef(false);
  const create = useCreateIssue(ws, projectKey);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (composingRef.current || create.isPending || !canSubmitIssue(form)) {
      return;
    }
    setMessage(undefined);
    create.mutate(createIssueBody(form), {
      onSuccess: (issue) => onCreated(issue.key),
      onError: (cause) => setMessage(errorMessage(cause, CREATE_FAILED)),
    });
  };
  const blocked = !canSubmitIssue(form) || create.isPending;
  return { form, setForm, message, composingRef, submit, blocked };
}

/** H01 새 이슈. 담당으로 지정된 사람의 받은함 알림은 W13-03이 붙인다 */
export function NewIssueDialog(props: NewIssueDialogProps) {
  const { ws, projectKey, open, onClose } = props;
  const { data: members } = useMembers(ws);
  const { data: labels } = useLabels(ws, projectKey);
  const { data: parents } = useParentOptions(ws, projectKey);
  const { form, setForm, message, composingRef, submit, blocked } =
    useNewIssueForm(props);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="새 이슈"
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
      <form
        id={FORM_ID}
        onSubmit={submit}
        onCompositionStart={() => {
          composingRef.current = true;
        }}
        onCompositionEnd={() => {
          composingRef.current = false;
        }}
      >
        <NewIssueFields
          form={form}
          members={members?.items ?? []}
          labels={labels?.items ?? []}
          parents={parents ?? []}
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
