import { type DocumentProposalItem, ErrorCode } from '@polaris/schema';
import { useState } from 'react';
import { ProposalChangeList } from '@/features/proposals/components/ProposalChangeList';
import type { ProposalDecision } from '@/features/proposals/hooks/use-proposals';
import { ApiError, errorMessage } from '@/shared/api-client';
import { Badge, Button } from '@/ui';

/** 이미 해결된 변경일 수도 있어, 다시 요청하기 전에 지금 문서부터 확인하게 한다 */
function ConflictAlert({ reasons }: { reasons: readonly string[] }) {
  return (
    <div
      role="alert"
      className="rounded-control bg-status-danger-bg px-3 py-2 text-body-sm text-status-danger-fg"
    >
      <p>제안한 뒤 문서가 바뀌어 수락할 수 없습니다.</p>
      {reasons.length > 0 && (
        <ul className="my-1 list-disc pl-5 text-caption">
          {reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      )}
      <p>
        지금 문서를 확인하고 제안을 거절하세요. 아직 필요한 변경이면 다시
        요청하세요.
      </p>
    </div>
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
  onAccept: (proposal: DocumentProposalItem) => void;
  onReject: (proposal: DocumentProposalItem) => void;
}) {
  const actorLabel = proposal.author.via
    ? `${proposal.author.name} (via ${proposal.author.via})`
    : proposal.author.name;
  return (
    <div className="flex min-h-64 min-w-0 flex-1 flex-col gap-3 rounded-control border border-border-subtle p-4 max-md:flex-none">
      <div className="flex shrink-0 items-start justify-between gap-2">
        <div>
          <p className="text-body-sm font-semibold text-text">
            {proposal.intent}
          </p>
          <p className="text-caption text-text-secondary">{actorLabel}</p>
        </div>
        {proposal.conflicted && <Badge tone="danger">충돌</Badge>}
      </div>
      {proposal.conflicted && (
        <ConflictAlert reasons={proposal.conflictReasons} />
      )}
      <ProposalChangeList
        key={proposal.id}
        proposalId={proposal.id}
        changes={proposal.changes}
      />
      {errorText && (
        <p role="alert" className="text-body-sm text-text-danger">
          {errorText}
        </p>
      )}
      <div className="mt-auto flex shrink-0 justify-end gap-2 pt-2">
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() => onReject(proposal)}
        >
          제안 거절
        </Button>
        <Button
          disabled={busy || proposal.conflicted}
          onClick={() => onAccept(proposal)}
        >
          제안 수락
        </Button>
      </div>
    </div>
  );
}

const DECISION_FAILED = '처리에 실패했습니다.';

/** 지금 보는 제안의 실패 문구. 충돌은 ConflictAlert가 알리므로 수락 실패를 겹쳐 쓰지 않는다 */
function proposalErrorText(
  proposal: DocumentProposalItem,
  { accept, reject }: ProposalDecision,
): string | null {
  const attempts = proposal.conflicted ? [reject] : [accept, reject];
  const failed = attempts.find(
    ({ error, variables }) => error !== null && variables?.id === proposal.id,
  );
  return failed ? errorMessage(failed.error, DECISION_FAILED) : null;
}

const isConflict = (error: Error | null): boolean =>
  error instanceof ApiError && error.code === ErrorCode.ProposalConflict;

/**
 * 실패한 제안이 목록에서 빠졌을 때의 문구. 없으면 다른 사람이 먼저 처리한 제안이 성공한 것처럼 보인다.
 * 충돌은 뺀다. 거절하라는 안내라서, 이미 처리돼 빠진 제안에는 할 일이 남지 않는다
 */
function departedErrorText(
  proposals: readonly DocumentProposalItem[],
  { accept, reject }: ProposalDecision,
): string | null {
  const failed = [accept, reject].find(({ error }) => error !== null);
  const target = failed?.variables;
  if (
    !failed ||
    !target ||
    isConflict(failed.error) ||
    proposals.some(({ id }) => id === target.id)
  ) {
    return null;
  }
  return `'${target.intent}' 제안: ${errorMessage(failed.error, DECISION_FAILED)}`;
}

function ProposalList({
  proposals,
  selectedId,
  onSelect,
}: {
  proposals: readonly DocumentProposalItem[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <ul className="flex w-56 shrink-0 flex-col gap-1.5 overflow-y-auto max-md:w-full max-md:overflow-visible">
      {proposals.map((item) => (
        <li key={item.id}>
          <button
            type="button"
            onClick={() => onSelect(item.id)}
            className={`w-full rounded-control border px-3 py-2 text-left text-body-sm ${
              item.id === selectedId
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
  );
}

/** 처음 보여 줄 제안. 다른 탭에 갔다 오면 마지막으로 처리한 제안부터 보여 실패 문구를 놓치지 않게 한다 */
function initialProposalId(
  proposals: readonly DocumentProposalItem[],
  { accept, reject }: ProposalDecision,
): string | null {
  const attemptedId = (accept.variables ?? reject.variables)?.id;
  const attempted = proposals.find(({ id }) => id === attemptedId);
  return (attempted ?? proposals[0])?.id ?? null;
}

/**
 * 제안 목록과 고른 제안의 변경 · 수락 · 거절(C14-1). 변경 목록만 스크롤되어 제목과 버튼은 늘 보인다.
 * decision은 탭을 옮겨도 남도록 창이 들고 있다
 */
export function ProposalsPane({
  proposals,
  decision,
}: {
  proposals: readonly DocumentProposalItem[];
  decision: ProposalDecision;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    initialProposalId(proposals, decision),
  );
  const selected =
    proposals.find((item) => item.id === selectedId) ?? proposals[0] ?? null;
  const departedError = departedErrorText(proposals, decision);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 max-md:flex-none">
      {departedError && (
        <p role="alert" className="text-body-sm text-text-danger">
          {departedError}
        </p>
      )}
      {selected ? (
        <div className="flex min-h-0 flex-1 gap-4 max-md:flex-none max-md:flex-col">
          <ProposalList
            proposals={proposals}
            selectedId={selected.id}
            onSelect={setSelectedId}
          />
          <ProposalDetail
            proposal={selected}
            busy={decision.busy}
            errorText={proposalErrorText(selected, decision)}
            onAccept={decision.onAccept}
            onReject={decision.onReject}
          />
        </div>
      ) : (
        <p className="py-6 text-center text-body-sm text-text-secondary">
          검토 대기 중인 제안이 없습니다.
        </p>
      )}
    </div>
  );
}
