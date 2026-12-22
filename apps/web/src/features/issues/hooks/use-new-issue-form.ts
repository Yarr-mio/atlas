import { type FormEvent, useRef, useState } from 'react';
import {
  type CreatedIssue,
  useCreateIssue,
} from '@/features/issues/hooks/use-issues';
import {
  canSubmitIssue,
  createIssueBody,
  type NewIssueForm,
} from '@/features/issues/lib/new-issue-form';
import { errorMessage } from '@/shared/api-client';

const CREATE_FAILED = '이슈를 만들지 못했습니다.';

export interface NewIssueFormOptions {
  ws: string;
  projectKey: string;
  /** 창을 열 때와 `계속 만들기`로 비운 뒤의 값 */
  initial: NewIssueForm;
  onCreated: (issueKey: string) => void;
}

/** 한글 조합 중의 Enter로 폼이 보내지지 않게 조합 중인지 기억한다 */
function useComposition() {
  const composingRef = useRef(false);
  return {
    isComposing: () => composingRef.current,
    onCompositionStart: () => {
      composingRef.current = true;
    },
    onCompositionEnd: () => {
      composingRef.current = false;
    },
  };
}

/** 새 이슈 창의 값 · 보내기. 만든 뒤 그 이슈로 가거나(기본), 창을 비우고 그대로 둔다(계속 만들기) */
export function useNewIssueForm({
  ws,
  projectKey,
  initial,
  onCreated,
}: NewIssueFormOptions) {
  const [form, setForm] = useState(initial);
  const [keepOpen, setKeepOpen] = useState(false);
  const [message, setMessage] = useState<string>();
  /** 계속 만들기로 방금 만든 이슈 키 */
  const [lastKey, setLastKey] = useState<string>();
  /** 이슈는 만들었는데 잇지 못한 것이 있다 */
  const [partial, setPartial] = useState<CreatedIssue>();
  const { isComposing, ...compositionProps } = useComposition();
  const create = useCreateIssue(ws, projectKey);
  const blocked = !canSubmitIssue(form) || create.isPending;

  const created = (result: CreatedIssue, element: HTMLFormElement) => {
    if (result.failedLinks.length > 0) {
      setPartial(result);
      return;
    }
    if (!keepOpen) {
      onCreated(result.issue.key);
      return;
    }
    setForm(initial);
    setLastKey(result.issue.key);
    element.querySelector('input')?.focus();
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isComposing() || blocked) {
      return;
    }
    const element = event.currentTarget;
    setMessage(undefined);
    setLastKey(undefined);
    create.mutate(
      { input: createIssueBody(form), links: form.links },
      {
        onSuccess: (result) => created(result, element),
        onError: (cause) => setMessage(errorMessage(cause, CREATE_FAILED)),
      },
    );
  };
  return {
    form,
    setForm,
    keepOpen,
    setKeepOpen,
    message,
    lastKey,
    partial,
    submit,
    compositionProps,
    blocked,
  };
}

export type NewIssueFormState = ReturnType<typeof useNewIssueForm>;
