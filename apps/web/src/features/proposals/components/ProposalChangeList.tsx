import {
  type DocumentProposalChangeSummary,
  type DocumentProposalItem,
  ProposalOpKind,
} from '@polaris/schema';
import { Badge } from '@/ui';

const OP_BADGE: Record<
  DocumentProposalChangeSummary['opKind'],
  { label: string; tone: 'success' | 'info' | 'danger' }
> = {
  [ProposalOpKind.enum.create]: { label: '추가', tone: 'success' },
  [ProposalOpKind.enum.edit]: { label: '수정', tone: 'info' },
  [ProposalOpKind.enum.delete]: { label: '삭제', tone: 'danger' },
};

/** 제안 변경 항목별 대상 이름 · 전/후 값 목록 (W14-05 #9) */
export function ProposalChangeList({
  proposalId,
  changes,
}: {
  proposalId: string;
  changes: DocumentProposalItem['changes'];
}) {
  return (
    <ul className="flex flex-col gap-2">
      {changes.map((change, index) => (
        <li
          key={`${proposalId}-${index}`}
          className="flex flex-col gap-1 rounded-control border border-border-subtle bg-surface-subtle px-2.5 py-2 text-body-sm text-text"
        >
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={OP_BADGE[change.opKind].tone}>
              {OP_BADGE[change.opKind].label}
            </Badge>
            <span>{change.label}</span>
            {change.targetLabel && (
              <span className="font-medium text-text-secondary">
                · {change.targetLabel}
              </span>
            )}
          </div>
          {(change.before !== undefined || change.after !== undefined) && (
            <div className="flex flex-col gap-0.5 pl-1 text-caption text-text-secondary">
              {change.before !== undefined && (
                <p className="truncate line-through">{change.before}</p>
              )}
              {change.after !== undefined && (
                <p className="truncate font-medium text-text">{change.after}</p>
              )}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
