import type { IssueDetail } from '@polaris/schema';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { detailApi } from '@/features/issues/detail/api/detail-api';
import type {
  FieldPatch,
  IssuePatch,
} from '@/features/issues/detail/lib/field-patch';
import {
  failedSave,
  type SaveResult,
  SaveResultKind,
} from '@/features/issues/detail/lib/save-result';
import type { IssueTarget } from '@/features/issues/lib/links';
import { wsKeys } from '@/shared/query/keys';

export type { IssuePatch };

/**
 * 이슈 고치기(S-8 version). 저장되거나 충돌이면 상세 캐시를 서버 값으로 바꾸고, 목록 · 보드는 다시 읽게 한다.
 * 제목 · 본문(save)은 충돌을 화면이 고르게 하고, 속성 한 칸(saveField)은 충돌이면 지금 값으로 패치를 다시 만들어
 * 한 번 더 보낸다. 두 번째도 충돌이면 보내지 않고 결과(지금 값)를 돌려준다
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
    async (patch: IssuePatch, version: number) => {
      setBusy(true);
      try {
        return await send(patch, version);
      } finally {
        setBusy(false);
      }
    },
    [send],
  );

  const saveField = useCallback(
    async (build: FieldPatch, issue: IssueDetail) => {
      setBusy(true);
      try {
        const first = await send(build(issue), issue.version);
        return first.kind === SaveResultKind.Conflict
          ? await send(build(first.current), first.current.version)
          : first;
      } finally {
        setBusy(false);
      }
    },
    [send],
  );

  return { save, saveField, busy };
}
