import type { IssueDetail, UpdateIssueInput } from '@polaris/schema';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { detailApi } from '@/features/issues/detail/api/detail-api';
import {
  failedSave,
  type SaveResult,
  SaveResultKind,
} from '@/features/issues/detail/lib/save-result';
import type { IssueTarget } from '@/features/issues/lib/links';
import { wsKeys } from '@/shared/query/keys';

export type IssuePatch = Omit<UpdateIssueInput, 'version'>;

/**
 * 이슈 고치기(S-8 version). 저장되거나 충돌이면 상세 캐시를 서버 값으로 바꾸고, 목록 · 보드는 다시 읽게 한다.
 * 제목 · 본문은 충돌을 화면이 고르게 하고(retry 없음), 속성 한 칸은 retry로 지금 값 위에 한 번 더 보낸다
 */
export function useIssueSave(target: IssueTarget) {
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const detailKey = wsKeys.issue(target.ws, target.projectKey, target.number);

  const adopt = useCallback(
    (detail: IssueDetail) => {
      client.setQueryData(detailKey, detail);
      void client.invalidateQueries({
        queryKey: wsKeys.issues(target.ws),
        predicate: ({ queryKey }) => queryKey.join() !== detailKey.join(),
      });
    },
    [client, detailKey, target.ws],
  );

  const send = useCallback(
    async (patch: IssuePatch, version: number): Promise<SaveResult> => {
      try {
        const detail = await detailApi.update(target, { ...patch, version });
        adopt(detail);
        return { kind: SaveResultKind.Saved, detail };
      } catch (cause) {
        const result = failedSave(cause);
        if (result.kind === SaveResultKind.Conflict) {
          adopt(result.current);
        }
        return result;
      }
    },
    [target, adopt],
  );

  const save = useCallback(
    async (patch: IssuePatch, version: number, retry = false) => {
      setBusy(true);
      try {
        const first = await send(patch, version);
        return retry && first.kind === SaveResultKind.Conflict
          ? await send(patch, first.current.version)
          : first;
      } finally {
        setBusy(false);
      }
    },
    [send],
  );

  return { save, busy };
}
