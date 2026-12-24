import { type IssueLink, IssueLinkKind } from '@polaris/schema';
import { Link } from '@tanstack/react-router';
import {
  CircleDot,
  ExternalLink,
  FileText,
  GitBranch,
  GitPullRequest,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { devDocLink } from '@/features/dev-docs';
import {
  type LinkOf,
  planningText,
} from '@/features/issues/detail/lib/issue-display';
import type { IssueTarget } from '@/features/issues/lib/links';
import { PullRequestBadge } from '@/shared/PullRequestBadge';
import { pullRequestName } from '@/shared/pull-request-name';
import { Badge } from '@/ui';

const DELETED = '삭제됨';
const LINK_CLASS =
  'inline-flex min-w-0 items-center gap-1 text-text-accent hover:underline';
const ICON_CLASS = 'size-4 shrink-0';

/** 지워진 대상: 흐린 이름 + "삭제됨" */
function Deleted({ name }: { name: string }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1 text-text-tertiary">
      <span className="truncate line-through">{name}</span>
      <Badge tone="neutral">{DELETED}</Badge>
    </span>
  );
}

function NameText({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <>
      {icon}
      <span className="truncate">{text}</span>
    </>
  );
}

/** 기획 항목: `PRD FR-03 · 채팅 재연결 ↗`(그 문서의 항목을 고른 채로 연다) */
function PlanningName({
  target,
  link,
}: {
  target: IssueTarget;
  link: LinkOf<typeof IssueLinkKind.enum.planning>;
}) {
  const text = planningText(link.target);
  if (link.deleted) {
    return <Deleted name={text} />;
  }
  return (
    <Link
      to="/w/$ws/p/$projectKey/planning/$kind"
      params={{
        ws: target.ws,
        projectKey: target.projectKey,
        kind: link.target.documentKind,
      }}
      search={{ anchor: link.target.itemKey }}
      className={LINK_CLASS}
    >
      <span className="truncate">{text}</span>
      <ExternalLink aria-hidden className="size-3.5 shrink-0" />
    </Link>
  );
}

/**
 * 연결 하나의 이름(E04 속성 · 연결 탭 · 머리 줄): 개발 문서(문서 아이콘) · 기획(`PRD FR-03 · 채팅 재연결 ↗`) ·
 * 브랜치 폴더(레포 별칭) · GitHub PR(지금 상태) · 이슈(새 탭). 지운 대상은 "삭제됨"
 */
export function LinkName({
  target,
  link,
}: {
  target: IssueTarget;
  link: IssueLink;
}) {
  if (link.kind === IssueLinkKind.enum.dev_doc) {
    return link.deleted ? (
      <Deleted name={link.title} />
    ) : (
      <Link {...devDocLink(target, link.devDocId)} className={LINK_CLASS}>
        <NameText
          icon={<FileText aria-hidden className={ICON_CLASS} />}
          text={link.title}
        />
      </Link>
    );
  }
  if (link.kind === IssueLinkKind.enum.planning) {
    return <PlanningName target={target} link={link} />;
  }
  if (link.kind === IssueLinkKind.enum.branch) {
    return (
      <span className="inline-flex min-w-0 items-center gap-1 text-text">
        <NameText
          icon={<GitBranch aria-hidden className={ICON_CLASS} />}
          text={link.name}
        />
        {link.repository && <Badge tone="outline">{link.repository}</Badge>}
      </span>
    );
  }
  const Icon =
    link.kind === IssueLinkKind.enum.github_pr ? GitPullRequest : CircleDot;
  return (
    <span className="inline-flex max-w-full min-w-0 items-center gap-1.5">
      <a
        href={link.url}
        target="_blank"
        rel="noreferrer"
        className={LINK_CLASS}
      >
        <NameText
          icon={<Icon aria-hidden className={ICON_CLASS} />}
          text={pullRequestName(link.title, link.pullRequest)}
        />
        <ExternalLink aria-hidden className="size-3.5 shrink-0" />
      </a>
      {link.pullRequest && <PullRequestBadge state={link.pullRequest.state} />}
    </span>
  );
}
