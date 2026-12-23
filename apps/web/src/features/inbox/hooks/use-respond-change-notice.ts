import { useCallback } from 'react';
import { inboxApi } from '@/features/inbox/api/inbox-api';
import type { PlanChangeItem } from '@/features/inbox/lib/plan-change';
import type { RespondChangeNoticeInput } from '@/features/inbox/lib/plan-change-contract';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';
import { useAction } from '@/shared/use-action';

const FAILED = '응답을 보내지 못했습니다. 다시 시도해 주세요.';

/** 기획 변경에 답한다(CD-23). 성공하면 받은함과 그 문서의 확인 n/m을 다시 읽고 onDone을 부른다 */
export function useRespondChangeNotice(
  ws: string,
  item: PlanChangeItem,
  onDone: () => void,
) {
  const invalidate = useInvalidate();
  const { documentId } = item.target;
  const done = useCallback(() => {
    invalidate(wsKeys.inbox(ws));
    invalidate(wsKeys.versions(ws, documentId));
    onDone();
  }, [invalidate, ws, documentId, onDone]);
  const action = useAction(done, FAILED);
  const respond = (input: Omit<RespondChangeNoticeInput, 'acknowledged'>) =>
    void action.run(() =>
      inboxApi.respond(ws, item.id, { acknowledged: true, ...input }),
    );
  return { busy: action.busy, message: action.message, respond };
}
