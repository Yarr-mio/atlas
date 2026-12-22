import { lazy, Suspense } from 'react';
import type { IssueBoardPageProps } from '@/features/issues/board/components/IssueBoardPage';
import type { IssueListPageProps } from '@/features/issues/list/components/IssueListPage';

const BoardChunk = lazy(async () => ({
  default: (await import('@/features/issues/board/components/IssueBoardPage'))
    .IssueBoardPage,
}));

const ListChunk = lazy(async () => ({
  default: (await import('@/features/issues/list/components/IssueListPage'))
    .IssueListPage,
}));

/** 이슈 보드(E01). 첫 화면 JS에 들지 않게 열 때 불러온다 */
export function LazyIssueBoardPage(props: IssueBoardPageProps) {
  return (
    <Suspense fallback={null}>
      <BoardChunk {...props} />
    </Suspense>
  );
}

/** 이슈 목록(E02). 첫 화면 JS에 들지 않게 열 때 불러온다 */
export function LazyIssueListPage(props: IssueListPageProps) {
  return (
    <Suspense fallback={null}>
      <ListChunk {...props} />
    </Suspense>
  );
}
