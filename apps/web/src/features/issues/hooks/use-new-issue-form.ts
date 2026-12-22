import { type FormEvent, useRef, useState } from 'react';
import {
  type SendIssueOptions,
  useSendIssue,
} from '@/features/issues/hooks/use-send-issue';
import {
  canSubmitIssue,
  createIssueBody,
  type NewIssueForm,
} from '@/features/issues/lib/new-issue-form';

export interface NewIssueFormOptions extends SendIssueOptions {
  /** 창을 열 때와 `계속 만들기`로 비운 뒤의 값 */
  initial: NewIssueForm;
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

/** 새 이슈 창의 값. 만든 뒤 그 이슈로 가거나(기본), 창을 비우고 그대로 둔다(계속 만들기) */
export function useNewIssueForm({ initial, ...options }: NewIssueFormOptions) {
  const [form, setForm] = useState(initial);
  const [keepOpen, setKeepOpen] = useState(false);
  /** 계속 만들기로 방금 만든 이슈 키 */
  const [lastKey, setLastKey] = useState<string>();
  const { isComposing, ...compositionProps } = useComposition();
  const { send, sending, ...result } = useSendIssue(options);
  const blocked = !canSubmitIssue(form) || sending;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isComposing() || blocked) {
      return;
    }
    const element = event.currentTarget;
    const startNext = (issueKey: string) => {
      setForm(initial);
      setLastKey(issueKey);
      element.querySelector('input')?.focus();
    };
    setLastKey(undefined);
    send(
      { input: createIssueBody(form), links: form.links },
      keepOpen ? startNext : undefined,
    );
  };
  return {
    ...result,
    form,
    setForm,
    keepOpen,
    setKeepOpen,
    lastKey,
    submit,
    compositionProps,
    blocked,
  };
}

export type NewIssueFormState = ReturnType<typeof useNewIssueForm>;
