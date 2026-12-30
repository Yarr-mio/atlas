import type {
  DocumentProposalItem,
  RevertiblePlanningChangeItem,
} from '@polaris/schema';
import { useState } from 'react';
import { ProposalsPane } from '@/features/proposals/components/ProposalsPane';
import {
  useProposalDecision,
  useRevertPlanningChange,
} from '@/features/proposals/hooks/use-proposals';
import { errorMessage } from '@/shared/api-client';
import { Badge, Button, Dialog } from '@/ui';

const ReviewTab = {
  Proposals: 'proposals',
  Changes: 'changes',
} as const;
type ReviewTab = (typeof ReviewTab)[keyof typeof ReviewTab];

function ChangesPane({
  changes,
  revert,
}: {
  changes: readonly RevertiblePlanningChangeItem[];
  revert: ReturnType<typeof useRevertPlanningChange>;
}) {
  if (changes.length === 0) {
    return (
      <p className="py-6 text-center text-body-sm text-text-secondary">
        바로 반영된 에이전트 변경이 없습니다.
      </p>
    );
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto max-md:flex-none">
      {revert.error && (
        <p role="alert" className="text-body-sm text-text-danger">
          {errorMessage(revert.error, '되돌리기에 실패했습니다.')}
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {changes.map((change) => {
          const actor = change.actors[0];
          const label = actor
            ? actor.via
              ? `${actor.name} (via ${actor.via})`
              : actor.name
            : '에이전트';
          return (
            <li
              key={change.changeId}
              className="flex items-center justify-between gap-3 rounded-control border border-border-subtle px-3 py-2.5 text-body-sm"
            >
              <div>
                <p className="font-medium text-text">
                  연산 {change.opsCount}건 반영 · {label}
                </p>
                <p className="text-caption text-text-tertiary">{change.at}</p>
              </div>
              {change.revertedAt !== null ? (
                <Badge tone="neutral">되돌림</Badge>
              ) : (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={revert.isPending}
                  onClick={() => revert.mutate(change.changeId)}
                >
                  되돌리기
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** 제안 집중 검토(C14-1 · C14-2 · C14-3 · C20) 및 바로 반영 변경 되돌리기 모달. 닫기는 X · Esc로 한다 */
export function ProposalReviewModal({
  documentId,
  initialTab,
  proposals,
  changes,
  onClose,
}: {
  documentId: string;
  initialTab: ReviewTab;
  proposals: readonly DocumentProposalItem[];
  changes: readonly RevertiblePlanningChangeItem[];
  onClose: () => void;
}) {
  const [tab, setTab] = useState<ReviewTab>(initialTab);
  const decision = useProposalDecision(documentId);
  const revert = useRevertPlanningChange(documentId);
  return (
    <Dialog
      open
      size="large"
      fixedHeight
      onClose={onClose}
      title="에이전트 제안 검토"
      description="제안을 단위로 수락/거절하거나 바로 반영된 변경을 역연산으로 되돌립니다."
    >
      <div className="flex min-h-0 flex-1 flex-col gap-4 max-md:flex-none">
        <div className="flex shrink-0 gap-2 border-b border-border-subtle pb-2">
          <Button
            size="sm"
            variant={tab === ReviewTab.Proposals ? 'primary' : 'ghost'}
            onClick={() => setTab(ReviewTab.Proposals)}
          >
            제안 ({proposals.length})
          </Button>
          <Button
            size="sm"
            variant={tab === ReviewTab.Changes ? 'primary' : 'ghost'}
            onClick={() => setTab(ReviewTab.Changes)}
          >
            바로 반영된 변경 ({changes.length})
          </Button>
        </div>
        {tab === ReviewTab.Proposals ? (
          <ProposalsPane proposals={proposals} decision={decision} />
        ) : (
          <ChangesPane changes={changes} revert={revert} />
        )}
      </div>
    </Dialog>
  );
}
