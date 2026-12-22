import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { boardApi } from '@/features/issues/board/api/api';
import type {
  IssueBoard,
  IssueSummary,
} from '@/features/issues/board/contract';
import type { BoardMove } from '@/features/issues/board/lib/board-move';
import type { IssueFilter } from '@/features/issues/filters/lib/issue-filter';
import { issueQuery } from '@/features/issues/filters/lib/issue-filter';
import { wsKeys } from '@/shared/query/keys';

export interface IssueTarget {
  ws: string;
  projectKey: string;
}

export function useIssueBoard(
  { ws, projectKey }: IssueTarget,
  filter: IssueFilter,
) {
  const query = issueQuery(filter);
  return useQuery({
    queryKey: wsKeys.issueBoard(ws, projectKey, query),
    queryFn: () => boardApi.board(ws, projectKey, query),
  });
}

/**
 * 카드 옮기기: 화면을 먼저 바꾸고(낙관적) 서버에 보낸다. 실패하면 원래 자리로 돌리고 알린다.
 * 끝나면 이슈 쿼리를 다시 읽는다(다른 사람 변경도 함께)
 */
export function useMoveIssue(
  { ws, projectKey }: IssueTarget,
  filter: IssueFilter,
) {
  const client = useQueryClient();
  const queryKey = wsKeys.issueBoard(ws, projectKey, issueQuery(filter));
  const [failed, setFailed] = useState(false);
  const mutation = useMutation({
    mutationFn: ({ card, move }: PendingMove) =>
      boardApi.move(ws, projectKey, card.number, move.input),
    onMutate: async ({ move }) => {
      await client.cancelQueries({ queryKey });
      const previous = client.getQueryData<IssueBoard>(queryKey);
      client.setQueryData(queryKey, move.board);
      setFailed(false);
      return { previous };
    },
    onError: (_error, _vars, context) => {
      client.setQueryData(queryKey, context?.previous);
      setFailed(true);
    },
    onSettled: () => client.invalidateQueries({ queryKey: wsKeys.issues(ws) }),
  });
  return {
    move: (pending: PendingMove, onSettled: () => void) =>
      mutation.mutate(pending, { onSettled }),
    failed,
    dismiss: () => setFailed(false),
  };
}

export interface PendingMove {
  card: IssueSummary;
  move: BoardMove;
}

export function useIssueLabels({ ws, projectKey }: IssueTarget) {
  return useQuery({
    queryKey: wsKeys.issueLabels(ws, projectKey),
    queryFn: () => boardApi.labels(ws, projectKey),
  });
}
