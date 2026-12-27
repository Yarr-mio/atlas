import { DocumentProposalStatus } from '@polaris/schema';
import { useState } from 'react';
import { ProposalReviewModal } from '@/features/proposals/components/ProposalReviewModal';
import {
  useDocumentProposals,
  useRevertiblePlanningChanges,
} from '@/features/proposals/hooks/use-proposals';
import { Badge, Button } from '@/ui';

type ReviewTab = 'proposals' | 'changes';

function BannerBar({
  openCount,
  conflictCount,
  revertibleCount,
  onOpen,
}: {
  openCount: number;
  conflictCount: number;
  revertibleCount: number;
  onOpen: (tab: ReviewTab) => void;
}) {
  const showOnlyRevert = openCount === 0 && revertibleCount > 0;
  return (
    <div
      role="region"
      aria-label="에이전트 제안 검토"
      className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border-subtle bg-accent-subtle px-6 py-2.5"
    >
      <div className="flex items-center gap-2 text-body-sm text-text">
        {openCount > 0 && <span>에이전트 제안 {openCount}건 검토 대기</span>}
        {conflictCount > 0 && (
          <Badge tone="danger">충돌 {conflictCount}건</Badge>
        )}
        {showOnlyRevert && (
          <span>되돌릴 수 있는 에이전트 변경 {revertibleCount}건</span>
        )}
      </div>
      <div className="flex items-center gap-2">
        {revertibleCount > 0 && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onOpen('changes')}
          >
            변경 되돌리기
          </Button>
        )}
        {openCount > 0 && (
          <Button size="sm" onClick={() => onOpen('proposals')}>
            제안 검토
          </Button>
        )}
      </div>
    </div>
  );
}

export interface ProposalBannerProps {
  documentId: string;
}

/** 기획 문서 머리 아래 에이전트 제안 알림 바(C14). 열린 제안 · 되돌릴 변경이 없으면 숨긴다 */
export function ProposalBanner({ documentId }: ProposalBannerProps) {
  const [openTab, setOpenTab] = useState<ReviewTab | null>(null);
  const proposalsQuery = useDocumentProposals(documentId);
  const changesQuery = useRevertiblePlanningChanges(documentId);
  const allProposals = proposalsQuery.data?.items ?? [];
  const allChanges = changesQuery.data?.items ?? [];
  const openProposals = allProposals.filter(
    (item) =>
      item.status === DocumentProposalStatus.enum.open ||
      item.status === DocumentProposalStatus.enum.conflicted,
  );
  const conflictCount = openProposals.filter((item) => item.conflicted).length;
  const revertibleCount = allChanges.filter(
    (c) => c.revertedAt === null,
  ).length;
  /** 사람이 그사이 고친 항목의 충돌이 보이도록 열 때 다시 읽는다 */
  const openReview = (tab: ReviewTab) => {
    void proposalsQuery.refetch();
    void changesQuery.refetch();
    setOpenTab(tab);
  };
  const hasBar = openProposals.length > 0 || revertibleCount > 0;
  if (openTab === null && !hasBar) {
    return null;
  }
  return (
    <>
      {hasBar && (
        <BannerBar
          openCount={openProposals.length}
          conflictCount={conflictCount}
          revertibleCount={revertibleCount}
          onOpen={openReview}
        />
      )}
      {openTab !== null && (
        <ProposalReviewModal
          documentId={documentId}
          initialTab={openTab}
          proposals={openProposals}
          changes={allChanges}
          onClose={() => setOpenTab(null)}
        />
      )}
    </>
  );
}
