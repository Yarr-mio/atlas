import { lazy, Suspense } from 'react';
import type { IssueDetailPageProps } from '@/features/issues/detail/components/IssueDetailPage';
import type { NewIssueDialogProps } from '@/features/issues/components/NewIssueDialog';

/** 이슈 화면 · 새 이슈 창은 첫 묶음에 넣지 않고 처음 그릴 때 받는다 */
const IssueDetailPageChunk = lazy(async () => ({
  default: (await import('@/features/issues/detail/components/IssueDetailPage'))
    .IssueDetailPage,
}));

const NewIssueDialogChunk = lazy(async () => ({
  default: (await import('@/features/issues/components/NewIssueDialog'))
    .NewIssueDialog,
}));

export function LazyIssueDetailPage(props: IssueDetailPageProps) {
  return (
    <Suspense fallback={null}>
      <IssueDetailPageChunk {...props} />
    </Suspense>
  );
}

/** 닫혀 있으면 묶음도 받지 않는다 */
export function LazyNewIssueDialog(props: NewIssueDialogProps) {
  if (!props.open) {
    return null;
  }
  return (
    <Suspense fallback={null}>
      <NewIssueDialogChunk {...props} />
    </Suspense>
  );
}
