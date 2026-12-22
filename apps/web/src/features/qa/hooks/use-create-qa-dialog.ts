import { QaCaseScale } from '@polaris/schema';
import { type FormEvent, useRef, useState } from 'react';
import { useCreateQaCase } from '@/features/qa/hooks/use-create-qa-case';
import { useQaAutoAssignees } from '@/features/qa/hooks/use-qa-auto-assignees';
import { mergeAutoAssignees } from '@/features/qa/lib/auto-assign';
import {
  canSubmitCreate,
  createQaCaseBody,
  type CreateQaCaseForm,
} from '@/features/qa/lib/create-input';
import { errorMessage } from '@/shared/api-client';

const CREATE_FAILED = 'QA 건을 만들지 못했습니다.';
const EMPTY_FORM: CreateQaCaseForm = {
  name: '',
  targets: [],
  refs: [],
  assigneeIds: [],
  dueOn: '',
  scale: QaCaseScale.enum.full,
  build: '',
};

function skippedIds(
  previous: readonly string[],
  next: readonly string[],
  skipped: ReadonlySet<string>,
): Set<string> {
  const removed = previous.filter((id) => !next.includes(id));
  return new Set([...skipped, ...removed]);
}

function shownForm(
  form: CreateQaCaseForm,
  autoIds: readonly string[],
  skipped: ReadonlySet<string>,
): CreateQaCaseForm {
  return {
    ...form,
    assigneeIds: mergeAutoAssignees(form.assigneeIds, autoIds, skipped),
  };
}

/** 만들기 창의 입력, 자동 담당, 제출 */
export function useCreateQaDialog(
  ws: string,
  projectKey: string,
  projectId: string | undefined,
  onClose: () => void,
) {
  const [form, setForm] = useState<CreateQaCaseForm>(EMPTY_FORM);
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set());
  const [message, setMessage] = useState<string>();
  const composingRef = useRef(false);
  const create = useCreateQaCase(ws, projectKey, projectId);
  const sources = useQaAutoAssignees(ws, projectKey, form.refs, form.targets);
  const shown = shownForm(form, sources.autoIds, skipped);

  const changeForm = (next: CreateQaCaseForm) => {
    setSkipped((current) =>
      skippedIds(shown.assigneeIds, next.assigneeIds, current),
    );
    setForm(next);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (composingRef.current || create.isPending || !canSubmitCreate(shown)) {
      return;
    }
    setMessage(undefined);
    create.mutate(createQaCaseBody(shown), {
      onSuccess: onClose,
      onError: (cause) => setMessage(errorMessage(cause, CREATE_FAILED)),
    });
  };

  return {
    shown,
    autoIds: sources.autoIds,
    tree: sources.tree.data,
    message,
    composingRef,
    blocked: !canSubmitCreate(shown) || create.isPending,
    changeForm,
    submit,
  };
}
