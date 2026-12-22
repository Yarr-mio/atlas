import type { TeamStatusIssue } from '@polaris/schema';
import { Link } from '@tanstack/react-router';
import { issueLink, type IssuesParams } from '@/features/issues/lib/links';
import { staleNotice, statusTone } from '@/features/issues/team/lib/team-row';
import { relativeTimeLabel } from '@/shared/time';
import { Badge } from '@/ui';

const VIA = 'via';
const AGENT = '에이전트';
const BLOCKED = '막힘';
const NO_UPDATE = '마지막 기록 없음';
const LAST_UPDATE = '마지막 기록';
const PR_PREFIX = 'PR #';

export interface TeamIssueRowProps {
  params: IssuesParams;
  issue: TeamStatusIssue;
  now: Date;
}

/** 마지막 진행 기록 한 줄: "요약" · 12분 전 · via 에이전트(W14 grant 자리) */
function LastUpdateLine({ issue, now }: { issue: TeamStatusIssue; now: Date }) {
  const last = issue.lastUpdate;
  if (last === null) {
    return <span>{NO_UPDATE}</span>;
  }
  const when = relativeTimeLabel(last.createdAt, now);
  return (
    <>
      <span className="min-w-0 truncate">
        {last.summary === '' ? LAST_UPDATE : `“${last.summary}”`}
        <span aria-hidden> · </span>
        <time dateTime={last.createdAt}>{when}</time>
      </span>
      {issue.lastUpdateViaAgent && (
        <span className="flex items-center gap-1">
          <Badge tone="outline">{VIA}</Badge>
          {AGENT}
        </span>
      )}
    </>
  );
}

/** 팀 현황 이슈 한 줄(E03): 키 · 제목 · 상태, 마지막 기록, 막힘 · 멈춤 · PR */
export function TeamIssueRow({ params, issue, now }: TeamIssueRowProps) {
  const notice = staleNotice(issue, now);
  return (
    <li className="flex flex-col gap-1.5">
      <p className="flex flex-wrap items-center gap-2">
        <Link
          {...issueLink(params, issue.key)}
          className="flex min-w-0 items-center gap-2 hover:underline"
        >
          <span className="text-body-sm text-text-tertiary">{issue.key}</span>
          <span className="truncate text-body font-medium text-text">
            {issue.title}
          </span>
        </Link>
        <Badge tone={statusTone(issue.status)}>{issue.status}</Badge>
        {issue.blocked && (
          <Badge tone="danger" title={issue.blockedReason ?? undefined}>
            {BLOCKED}
          </Badge>
        )}
        {issue.pullRequests.map((pr) => (
          <a
            key={pr.url}
            href={pr.url}
            target="_blank"
            rel="noreferrer"
            className="text-body-sm text-text-accent hover:underline"
          >
            {pr.number === null ? pr.url : `${PR_PREFIX}${pr.number}`}
          </a>
        ))}
      </p>
      <p className="flex flex-wrap items-center gap-2 text-body-sm text-text-secondary">
        <LastUpdateLine issue={issue} now={now} />
      </p>
      {notice !== null && (
        <p>
          <Badge tone="warning" dot>
            {notice}
          </Badge>
        </p>
      )}
    </li>
  );
}
