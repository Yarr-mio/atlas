import { useState } from 'react';
import { manageApi } from '@/features/dev-docs/manage/api/api';
import { errorMessage } from '@/shared/api-client';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';

const FAILED = '이름을 바꾸지 못했습니다. 다시 시도해 주세요.';

export interface DevDocTarget {
  ws: string;
  projectKey: string;
  devDocId: string;
}

/** 이름 바꾸기 결과: 바꿨음 · 이름은 바꿨지만 링크 일부를 못 고침 · 실패 */
export const RenameOutcome = {
  Done: 'done',
  LinksFailed: 'links_failed',
  Failed: 'failed',
} as const;
export type RenameOutcome = (typeof RenameOutcome)[keyof typeof RenameOutcome];

/**
 * 개발 문서 이름 바꾸기(D-5, W11 결정 3 · 4). 바꾸면 머리 · 트리를 다시 읽는다.
 * 링크 수정이 실패해도 이름은 바뀌므로 같은 이름으로 다시 보내면 남은 링크를 고친다
 */
export function useRenameDevDoc({ ws, projectKey, devDocId }: DevDocTarget) {
  const invalidate = useInvalidate();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();

  const rename = async (title: string): Promise<RenameOutcome> => {
    setBusy(true);
    setMessage(undefined);
    try {
      const result = await manageApi.rename(ws, projectKey, devDocId, title);
      return result.linksRewritten === false
        ? RenameOutcome.LinksFailed
        : RenameOutcome.Done;
    } catch (cause) {
      setMessage(errorMessage(cause, FAILED));
      return RenameOutcome.Failed;
    } finally {
      setBusy(false);
      invalidate(wsKeys.devDocs(ws));
    }
  };

  return { rename, busy, message };
}
