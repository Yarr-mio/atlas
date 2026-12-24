import { lazy, Suspense } from 'react';
import type { ProposalBannerProps } from '@/features/proposals/components/ProposalBanner';

/** 기획 문서 화면의 제안 배너 · 검토 모달을 첫 화면 묶음에서 떼어 지연 로딩한다 */
const ProposalBannerChunk = lazy(async () => ({
  default: (await import('@/features/proposals/components/ProposalBanner'))
    .ProposalBanner,
}));

export function LazyProposalBanner(props: ProposalBannerProps) {
  return (
    <Suspense fallback={null}>
      <ProposalBannerChunk {...props} />
    </Suspense>
  );
}
