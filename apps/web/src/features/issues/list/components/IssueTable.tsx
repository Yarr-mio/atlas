import type { IssueSummary } from '@polaris/schema';
import { Link } from '@tanstack/react-router';
import { issueLink, type IssuesParams } from '@/features/issues/lib/links';
import {
  CLAIM_KIND,
  claimView,
  issueNote,
  NO_ASSIGNEE,
  NO_VALUE,
} from '@/features/issues/lib/summary';
import { ISSUE_STATUS_TONE } from '@/features/issues/lib/status';
import { Avatar, Badge, cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const HEAD_CLASS =
  'px-3 py-2.5 text-left text-caption font-medium text-text-tertiary';
const CELL_CLASS = 'px-3 py-3 text-body-sm';

function StatusCell({ issue }: { issue: IssueSummary }) {
  return (
    <span className="flex flex-wrap gap-1">
      <Badge tone={ISSUE_STATUS_TONE[issue.status]}>{issue.status}</Badge>
      {issue.blocked && (
        <Badge tone="danger" dot>
          blocked
        </Badge>
      )}
      {issue.stale && (
        <Badge tone="warning" dot>
          멈춤
        </Badge>
      )}
    </span>
  );
}

function AssigneeCell({ issue }: { issue: IssueSummary }) {
  const [first] = issue.assignees;
  return first ? (
    <span className="flex items-center gap-1.5">
      <Avatar aria-hidden name={first.name} size={20} />
      {first.name}
    </span>
  ) : (
    <span className="text-text-tertiary">{NO_ASSIGNEE}</span>
  );
}

/** 점유: 에이전트면 via 알약, 만료면 주황 배지(E02) */
function ClaimCell({ issue, now }: { issue: IssueSummary; now: Date }) {
  const claim = claimView(issue, now);
  if (claim.kind === CLAIM_KIND.expired) {
    return (
      <Badge tone="warning" dot>
        점유 만료
      </Badge>
    );
  }
  if (claim.kind === CLAIM_KIND.none) {
    return <span className="text-text-tertiary">{NO_VALUE}</span>;
  }
  return claim.kind === CLAIM_KIND.agent ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-2 text-caption text-text-secondary">
      via {claim.name}
    </span>
  ) : (
    <span>{claim.name}</span>
  );
}

/** E02 흰 카드 표: 키 · 제목 · 상태 · 담당 · 점유 · 최근 기록 */
export function IssueTable({
  params,
  issues,
  now,
}: {
  /** 제목을 누르면 이슈 상세(#310)로 간다 */
  params: IssuesParams;
  issues: readonly IssueSummary[];
  now: Date;
}) {
  return (
    <div className="overflow-hidden rounded-card border border-border-subtle bg-surface">
      <table className="w-full border-collapse">
        <thead className="border-b border-border-subtle">
          <tr>
            {['키', '제목', '상태', '담당', '점유', '최근 기록'].map(
              (label) => (
                <th key={label} className={HEAD_CLASS}>
                  {label}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {issues.map((issue) => (
            <tr
              key={issue.id}
              className="border-b border-border-subtle last:border-0 hover:bg-surface-hover"
            >
              <td className={`${CELL_CLASS} text-text-tertiary`}>
                {issue.key}
              </td>
              <td className={`${CELL_CLASS} font-medium text-text`}>
                <Link
                  {...issueLink(params, issue.key)}
                  className={cx(FOCUS_RING, 'rounded-control hover:underline')}
                >
                  {issue.title}
                </Link>
              </td>
              <td className={CELL_CLASS}>
                <StatusCell issue={issue} />
              </td>
              <td className={CELL_CLASS}>
                <AssigneeCell issue={issue} />
              </td>
              <td className={CELL_CLASS}>
                <ClaimCell issue={issue} now={now} />
              </td>
              <td className={`${CELL_CLASS} text-text-secondary`}>
                {issueNote(issue, now)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
