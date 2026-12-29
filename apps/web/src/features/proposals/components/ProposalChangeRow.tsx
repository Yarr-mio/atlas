import {
  type DocumentProposalChangeSummary,
  ProposalOpKind,
} from '@polaris/schema';
import { ChevronRight } from 'lucide-react';
import { useId, useState } from 'react';
import { ProposalDiffLine } from '@/features/proposals/components/ProposalDiffLine';
import { Badge, cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const OP_BADGE: Record<
  DocumentProposalChangeSummary['opKind'],
  { label: string; tone: 'success' | 'info' | 'danger' }
> = {
  [ProposalOpKind.enum.create]: { label: '추가', tone: 'success' },
  [ProposalOpKind.enum.edit]: { label: '수정', tone: 'info' },
  [ProposalOpKind.enum.delete]: { label: '삭제', tone: 'danger' },
};

function ChangeTitle({ change }: { change: DocumentProposalChangeSummary }) {
  const badge = OP_BADGE[change.opKind];
  return (
    <span className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
      <Badge tone={badge.tone}>{badge.label}</Badge>
      <span>{change.label}</span>
      {change.targetLabel && (
        <span className="font-medium text-text-secondary">
          · {change.targetLabel}
        </span>
      )}
    </span>
  );
}

/** 접혀 있을 때의 한 줄 요약 */
function ChangeSnippet({ change }: { change: DocumentProposalChangeSummary }) {
  if (change.before === undefined && change.after === undefined) {
    return null;
  }
  return (
    <span className="flex min-w-0 flex-col gap-0.5 text-caption text-text-secondary">
      {change.before !== undefined && (
        <span className="truncate line-through">{change.before}</span>
      )}
      {change.after !== undefined && (
        <span className="truncate font-medium text-text">{change.after}</span>
      )}
    </span>
  );
}

const ROW_CLASS =
  'shrink-0 rounded-control border border-border-subtle bg-surface-subtle text-body-sm text-text';

/** 제안의 변경 하나. 누르면 그 자리에서 전/후 전체 내용을 펼친다. 추가는 후만, 삭제는 전만 있다 */
export function ProposalChangeRow({
  change,
}: {
  change: DocumentProposalChangeSummary;
}) {
  const [expanded, setExpanded] = useState(false);
  const detailId = useId();
  const { detail } = change;
  if (!detail) {
    return (
      <li className={cx(ROW_CLASS, 'flex flex-col gap-1 px-2.5 py-2')}>
        <ChangeTitle change={change} />
        <ChangeSnippet change={change} />
      </li>
    );
  }
  return (
    <li className={ROW_CLASS}>
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={expanded ? detailId : undefined}
        onClick={() => setExpanded((value) => !value)}
        className={cx(
          'flex w-full items-start gap-1.5 rounded-control px-2.5 py-2 text-left hover:bg-surface-hover',
          FOCUS_RING,
        )}
      >
        <ChevronRight
          aria-hidden
          className={cx(
            'mt-0.5 size-4 shrink-0 text-icon-subtle transition-transform',
            expanded && 'rotate-90',
          )}
        />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <ChangeTitle change={change} />
          {!expanded && <ChangeSnippet change={change} />}
        </span>
      </button>
      {expanded && (
        <div id={detailId} className="flex flex-col gap-2 px-2.5 pb-2.5">
          {detail.before !== null && (
            <ProposalDiffLine kind="before" text={detail.before} />
          )}
          {detail.after !== null && (
            <ProposalDiffLine kind="after" text={detail.after} />
          )}
        </div>
      )}
    </li>
  );
}
