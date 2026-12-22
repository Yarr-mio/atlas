import { lazy, Suspense } from 'react';
import type { TeamStatusPageProps } from '@/features/issues/team/components/TeamStatusPage';

/** 팀 현황 화면은 첫 묶음에 넣지 않고 처음 열 때 받는다 */
const TeamStatusPageChunk = lazy(async () => ({
  default: (await import('@/features/issues/team/components/TeamStatusPage'))
    .TeamStatusPage,
}));

export function LazyTeamStatusPage(props: TeamStatusPageProps) {
  return (
    <Suspense fallback={null}>
      <TeamStatusPageChunk {...props} />
    </Suspense>
  );
}
