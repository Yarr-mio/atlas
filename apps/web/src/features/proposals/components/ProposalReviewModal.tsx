import {
  type DocumentProposalChangeSummary,
  type DocumentProposalItem,
  ProposalOpKind,
  type RevertiblePlanningChangeItem,
} from '@polaris/schema';
import { useState } from 'react';
import {
  useAcceptProposal,
  useRejectProposal,
  useRevertPlanningChange,
} from '@/features/proposals/hooks/use-proposals';
import { Badge, Button, Dialog } from '@/ui';

const ReviewTab = {
  Proposals: 'proposals',
  Changes: 'changes',
} as const;
type ReviewTab = (typeof ReviewTab)[keyof typeof ReviewTab];

const OP_BADGE: Record<
  DocumentProposalChangeSummary['opKind'],
  { label: string; tone: 'success' | 'info' | 'danger' }
> = {
  [ProposalOpKind.enum.create]: { label: '추가', tone: 'success' },
  [ProposalOpKind.enum.edit]: { label: '수정', tone: 'info' },
  [ProposalOpKind.enum.delete]: { label: '삭제', tone: 'danger' },
};

function errorMessageOf(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function ConflictAlert({ anchors }: { anchors: readonly string[] }) {
  return (
    <div
      role="alert"
      className="rounded-control bg-status-danger-bg px-3 py-2 text-body-sm text-status-danger-fg"
    >
      제안 이후 대상 항목이 변경되어 수락할 수 없습니다. 거절 후 다시
      요청하세요.
      {anchors.length > 0 && (
        <p className="mt-1 text-caption">충돌 항목: {anchors.join(', ')}</p>
      )}
    </div>
  );
}

function ProposalChangeList({
  proposalId,
  changes,
}: {
  proposalId: string;
  changes: DocumentProposalItem['changes'];
}) {
  return (
    <ul className="flex flex-col gap-1.5">
      {changes.map((change, index) => (
        <li
          key={`${proposalId}-${index}`}
          className="flex items-center gap-2 text-body-sm text-text"
        >
          <Badge tone={OP_BADGE[change.opKind].tone}>
            {OP_BADGE[change.opKind].label}
          </Badge>
          <span>{change.label}</span>
        </li>
      ))}
    </ul>
  );
}

function ProposalDetail({
  proposal,
  busy,
  errorText,
  onAccept,
  onReject,
}: {
  proposal: DocumentProposalItem;
  busy: boolean;
  errorText: string | null;
  onAccept: (id: string) => void;
  onReject: (id: string) => void;
}) {
  const actorLabel = proposal.author.via
    ? `${proposal.author.name} (via ${proposal.author.via})`
    : proposal.author.name;
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-3 rounded-control border border-border-subtle p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-body-sm font-semibold text-text">
            {proposal.intent}
          </p>
          <p className="text-caption text-text-secondary">{actorLabel}</p>
        </div>
        {proposal.conflicted && <Badge tone="danger">충돌</Badge>}
      </div>
      {proposal.conflicted && (
        <ConflictAlert anchors={proposal.conflictAnchors} />
      )}
      <ProposalChangeList proposalId={proposal.id} changes={proposal.changes} />
      {errorText && (
        <p role="alert" className="text-body-sm text-text-danger">
          {errorText}
        </p>
      )}
      <div className="mt-auto flex justify-end gap-2 pt-2">
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() => onReject(proposal.id)}
        >
          제안 거절
        </Button>
        <Button
          disabled={busy || proposal.conflicted}
          onClick={() => onAccept(proposal.id)}
        >
          제안 수락
        </Button>
      </div>
    </div>
  );
}

function ProposalsPane({
  proposals,
  documentId,
}: {
  proposals: readonly DocumentProposalItem[];
  documentId: string;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(
    proposals[0]?.id ?? null,
  );
  const accept = useAcceptProposal(documentId);
  const reject = useRejectProposal(documentId);
  const selected =
    proposals.find((item) => item.id === selectedId) ?? proposals[0] ?? null;
  if (!selected) {
    return (
      <p className="py-6 text-center text-body-sm text-text-secondary">
        검토 대기 중인 제안이 없습니다.
      </p>
    );
  }
  const error = accept.error ?? reject.error;
  return (
    <div className="flex gap-4 max-md:flex-col">
      <ul className="flex w-56 shrink-0 flex-col gap-1.5 max-md:w-full">
        {proposals.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => setSelectedId(item.id)}
              className={`w-full rounded-control border px-3 py-2 text-left text-body-sm ${
                item.id === selected.id
                  ? 'border-border-accent bg-accent-subtle text-text'
                  : 'border-border-subtle bg-surface text-text-secondary hover:bg-surface-hover'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-medium">{item.intent}</span>
                {item.conflicted && <Badge tone="danger">충돌</Badge>}
              </div>
              <p className="mt-0.5 text-caption text-text-tertiary">
                연산 {item.opsCount}건 · {item.author.via ?? item.author.name}
              </p>
            </button>
          </li>
        ))}
      </ul>
      <ProposalDetail
        proposal={selected}
        busy={accept.isPending || reject.isPending}
        errorText={error ? errorMessageOf(error, '처리에 실패했습니다.') : null}
        onAccept={(id) => accept.mutate(id)}
        onReject={(id) => reject.mutate(id)}
      />
    </div>
  );
}

function ChangesPane({
  changes,
  documentId,
}: {
  changes: readonly RevertiblePlanningChangeItem[];
  documentId: string;
}) {
  const revert = useRevertPlanningChange(documentId);
  if (changes.length === 0) {
    return (
      <p className="py-6 text-center text-body-sm text-text-secondary">
        바로 반영된 에이전트 변경이 없습니다.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      {revert.error && (
        <p role="alert" className="text-body-sm text-text-danger">
          {errorMessageOf(revert.error, '되돌리기에 실패했습니다.')}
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

/** 제안 집중 검토(C14-1 · C20) 및 바로 반영 변경 되돌리기 모달 */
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
  return (
    <Dialog
      open
      size="large"
      onClose={onClose}
      title="에이전트 제안 검토"
      description="제안을 단위로 수락/거절하거나 바로 반영된 변경을 역연산으로 되돌립니다."
      footer={
        <Button variant="secondary" onClick={onClose}>
          닫기
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex gap-2 border-b border-border-subtle pb-2">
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
          <ProposalsPane proposals={proposals} documentId={documentId} />
        ) : (
          <ChangesPane changes={changes} documentId={documentId} />
        )}
      </div>
    </Dialog>
  );
}
