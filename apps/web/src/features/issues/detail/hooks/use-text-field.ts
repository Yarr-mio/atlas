import type { IssueDetail } from '@polaris/schema';
import { useRef, useState } from 'react';
import type { IssuePatch } from '@/features/issues/detail/lib/field-patch';
import {
  type SaveResult,
  SaveResultKind,
} from '@/features/issues/detail/lib/save-result';

/** 제목 · 본문처럼 그 자리에서 고치는 글 칸 */
export type TextFieldName = 'title' | 'bodyMd';

export interface TextFieldOptions {
  field: TextFieldName;
  issue: IssueDetail;
  save: (patch: IssuePatch, version: number) => Promise<SaveResult>;
}

/**
 * 고치는 중인 글(draft)과 충돌 상태. 저장이 version 충돌이면 쓰던 글을 그대로 두고 지금 값(conflict)을 보여 준다.
 * 내 글로 저장하면 지금 값의 version으로 다시 보내고, 지금 값을 쓰면 쓰던 글을 버린다
 */
export function useTextField({ field, issue, save }: TextFieldOptions) {
  const [draft, setDraft] = useState<string | null>(null);
  const [conflict, setConflict] = useState<IssueDetail | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  /** 보내는 중(Enter 뒤 응답 전 blur가 옛 version으로 한 번 더 보내지 않게) */
  const sending = useRef(false);

  const finish = (result: SaveResult) => {
    if (result.kind === SaveResultKind.Saved) {
      setDraft(null);
      setConflict(null);
      setMessage(null);
      return;
    }
    if (result.kind === SaveResultKind.Conflict) {
      setConflict(result.current);
      return;
    }
    setMessage(result.message);
  };

  const submit = async (version: number) => {
    if (draft === null || sending.current) {
      return;
    }
    if (draft === issue[field] && conflict === null) {
      setDraft(null);
      return;
    }
    setMessage(null);
    sending.current = true;
    try {
      finish(await save({ [field]: draft }, version));
    } finally {
      sending.current = false;
    }
  };

  return {
    draft,
    conflict,
    message,
    editing: draft !== null,
    start: () => setDraft(issue[field]),
    change: setDraft,
    cancel: () => {
      setDraft(null);
      setConflict(null);
      setMessage(null);
    },
    submit: () => submit(issue.version),
    /** 충돌: 지금 값 위에 내 글로 저장 */
    keepMine: () => submit(conflict?.version ?? issue.version),
    /** 충돌: 쓰던 글을 버리고 지금 값을 쓴다 */
    takeCurrent: () => {
      setDraft(null);
      setConflict(null);
    },
  };
}

export type TextField = ReturnType<typeof useTextField>;
