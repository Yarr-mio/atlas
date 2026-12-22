import type { IssueDetail } from '@polaris/schema';
import { useRef, useState } from 'react';
import {
  type SaveResult,
  SaveResultKind,
} from '@/features/issues/detail/lib/save-result';
import {
  editOn,
  type SaveText,
  sendEdit,
  type TextEdit,
  type TextFieldName,
} from '@/features/issues/detail/lib/text-edit';

export interface TextFieldOptions {
  field: TextFieldName;
  issue: IssueDetail;
  save: SaveText;
}

/**
 * 고치는 중인 글(draft)과 충돌 상태. 저장은 지금 화면의 version이 아니라 바탕 값의 version으로 보내, 고치는 동안
 * SSE로 상세를 다시 읽어도 남이 먼저 저장한 글을 모르고 덮지 않는다. 충돌이면 쓰던 글을 그대로 두고 지금 값(conflict)을
 * 보여 주며, 내 글로 저장하면 그 값을 바탕으로 다시 보내고, 지금 값을 쓰면 쓰던 글을 버린다
 */
export function useTextField({ field, issue, save }: TextFieldOptions) {
  const [edit, setEdit] = useState<TextEdit | null>(null);
  const [conflict, setConflict] = useState<IssueDetail | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  /** 보내는 중(Enter 뒤 응답 전 blur가 한 번 더 보내지 않게) */
  const sending = useRef(false);

  const close = () => {
    setEdit(null);
    setConflict(null);
    setMessage(null);
  };

  const finish = (result: SaveResult) => {
    if (result.kind === SaveResultKind.Saved) {
      close();
    } else if (result.kind === SaveResultKind.Conflict) {
      const { current } = result;
      setConflict(current);
      setEdit((now) => now && editOn(current, field, now.draft));
    } else {
      setMessage(result.message);
    }
  };

  const submit = async () => {
    if (edit === null || sending.current) {
      return;
    }
    if (edit.draft === edit.baseText && conflict === null) {
      close();
      return;
    }
    setMessage(null);
    sending.current = true;
    try {
      finish(await sendEdit(save, field, edit));
    } finally {
      sending.current = false;
    }
  };

  return {
    draft: edit?.draft ?? null,
    conflict,
    message,
    editing: edit !== null,
    start: () => setEdit(editOn(issue, field)),
    change: (draft: string) => setEdit((now) => now && { ...now, draft }),
    cancel: close,
    submit,
    /** 충돌: 지금 값 위에 내 글로 저장(바탕이 이미 충돌 화면의 지금 값이다) */
    keepMine: submit,
    /** 충돌: 쓰던 글을 버리고 지금 값을 쓴다 */
    takeCurrent: close,
  };
}

export type TextField = ReturnType<typeof useTextField>;
