import type { RespondChangeNoticeInput } from '@polaris/schema';
import { useMutation, useMutationState } from '@tanstack/react-query';
import { inboxApi } from '@/features/inbox/api/inbox-api';
import type { PlanChangeItem } from '@/features/inbox/lib/plan-change';
import { errorMessage } from '@/shared/api-client';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';

const FAILED = '응답을 보내지 못했습니다. 다시 시도해 주세요.';
const PENDING = 'pending';

export type ChangeNoticeAnswer = Omit<RespondChangeNoticeInput, 'acknowledged'>;

/**
 * 기획 변경에 답한다(CD-23). 성공하면 받은함과 그 문서의 확인 n/m을 다시 읽는다.
 * 보내는 중 · 실패는 mutation 캐시에서 읽어, 탭을 옮겨 줄이 새로 그려져도 남는다
 */
export function useRespondChangeNotice(
  ws: string,
  item: PlanChangeItem,
  onSent: (answer: ChangeNoticeAnswer) => void,
) {
  const invalidate = useInvalidate();
  const mutationKey = [...wsKeys.inbox(ws), 'response', item.id];
  const { mutate } = useMutation({
    mutationKey,
    networkMode: 'always',
    mutationFn: (answer: ChangeNoticeAnswer) =>
      inboxApi.respond(ws, item.id, { acknowledged: true, ...answer }),
    onSuccess: (_reply, answer) => {
      onSent(answer);
      invalidate(wsKeys.inbox(ws));
      invalidate(wsKeys.versions(ws, item.target.documentId));
    },
  });
  const last = useMutationState({
    filters: { mutationKey, exact: true },
    select: ({ state }) => state,
  }).at(-1);
  return {
    busy: last?.status === PENDING,
    message: last?.error ? errorMessage(last.error, FAILED) : undefined,
    respond: mutate,
  };
}
