import { lazy, Suspense } from 'react';
import type { IssueTransitionSectionProps } from '@/features/project/components/IssueTransitionSection';

const IssueTransitionSectionChunk = lazy(async () => ({
  default: (
    await import('@/features/project/components/IssueTransitionSection')
  ).IssueTransitionSection,
}));

/** 설정 화면에서만 쓰는 카드라 첫 묶음에 넣지 않는다 */
export function LazyIssueTransitionSection(props: IssueTransitionSectionProps) {
  return (
    <Suspense fallback={null}>
      <IssueTransitionSectionChunk {...props} />
    </Suspense>
  );
}
