import type { QaCase } from '@polaris/schema';
import { useState } from 'react';
import { useQaDevDocTree } from '@/features/qa/hooks/use-qa-auto-assignees';
import { useUpdateQaCase } from '@/features/qa/hooks/use-update-qa-case';
import { canSubmitCreate } from '@/features/qa/lib/create-input';
import {
  changedQaCaseInput,
  formFromQaCase,
} from '@/features/qa/lib/edit-input';
import { errorMessage } from '@/shared/api-client';

const SAVE_FAILED = 'QA 건을 수정하지 못했습니다.';

/** 수정 창의 입력과 달라진 칸만 담은 제출 */
export function useEditQaDialog({
  ws,
  projectKey,
  projectId,
  item,
  onClose,
}: {
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  item: QaCase;
  onClose: () => void;
}) {
  const [initial] = useState(() => formFromQaCase(item));
  const [form, setForm] = useState(initial);
  const [message, setMessage] = useState<string>();
  const update = useUpdateQaCase(ws, projectKey, projectId, item.id);
  const tree = useQaDevDocTree(ws, projectKey);
  const blocked = !canSubmitCreate(form) || update.isPending;

  const submit = () => {
    if (blocked) {
      return;
    }
    const input = changedQaCaseInput(initial, form);
    if (input === null) {
      onClose();
      return;
    }
    setMessage(undefined);
    update.mutate(input, {
      onSuccess: onClose,
      onError: (cause) => setMessage(errorMessage(cause, SAVE_FAILED)),
    });
  };

  return {
    form,
    tree: tree.data,
    message,
    blocked,
    changeForm: setForm,
    submit,
  };
}
