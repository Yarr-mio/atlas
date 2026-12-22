import {
  type IssueDetail,
  type IssuePerson,
  type IssuePriority,
  type IssueStatus,
  type IssueSummary,
  isIssueStale,
  issueKey,
  type LabelColor,
  type StatusUpdateKind,
} from '@polaris/schema';

const PERSON = { select: { id: true, name: true } } as const;
const MEMBER_PERSON = { select: { user: PERSON } } as const;

/** 요약 한 줄이 읽는 칸 */
export const ISSUE_SUMMARY_INCLUDE = {
  project: { select: { key: true } },
  parent: { select: { number: true, title: true, deletedAt: true } },
  assignees: {
    select: { member: MEMBER_PERSON },
    orderBy: { userId: 'asc' as const },
  },
  labels: {
    select: { label: { select: { id: true, name: true, color: true } } },
  },
  claim: {
    select: { viaGrantId: true, expiresAt: true, member: MEMBER_PERSON },
  },
  statusUpdates: {
    take: 1,
    orderBy: { createdAt: 'desc' as const },
    select: { kind: true, summary: true, createdAt: true, actor: PERSON },
  },
} as const;

/** 상세는 요약 + 하위 이슈 · 만든 사람 */
export const ISSUE_DETAIL_INCLUDE = {
  ...ISSUE_SUMMARY_INCLUDE,
  creator: PERSON,
  children: {
    where: { deletedAt: null },
    select: { number: true, title: true, status: true },
    orderBy: { number: 'asc' as const },
  },
} as const;

interface Person {
  id: string;
  name: string;
}

export interface IssueSummaryRow {
  id: string;
  number: number;
  title: string;
  status: IssueStatus;
  blocked: boolean;
  blockedReason: string | null;
  priority: IssuePriority;
  rank: string;
  version: number;
  statusChangedAt: Date;
  updatedAt: Date;
  project: { key: string };
  parent: { number: number; title: string; deletedAt: Date | null } | null;
  assignees: { member: { user: Person } }[];
  labels: { label: { id: string; name: string; color: LabelColor } }[];
  claim: {
    viaGrantId: string | null;
    expiresAt: Date;
    member: { user: Person };
  } | null;
  statusUpdates: {
    kind: StatusUpdateKind;
    summary: string;
    createdAt: Date;
    actor: Person | null;
  }[];
}

export interface IssueDetailRow extends IssueSummaryRow {
  bodyMd: string;
  createdAt: Date;
  creator: Person;
  children: { number: number; title: string; status: IssueStatus }[];
}

function person(user: Person): IssuePerson {
  return { userId: user.id, name: user.name };
}

function laterOf(a: Date, b: Date | undefined): Date {
  return b !== undefined && b > a ? b : a;
}

export function toIssueSummary(row: IssueSummaryRow, now: Date): IssueSummary {
  const projectKey = row.project.key;
  const [last] = row.statusUpdates;
  return {
    id: row.id,
    number: row.number,
    key: issueKey(projectKey, row.number),
    title: row.title,
    status: row.status,
    blocked: row.blocked,
    blockedReason: row.blockedReason,
    priority: row.priority,
    rank: row.rank,
    version: row.version,
    parent:
      row.parent && row.parent.deletedAt === null
        ? {
            number: row.parent.number,
            key: issueKey(projectKey, row.parent.number),
            title: row.parent.title,
          }
        : null,
    assignees: row.assignees.map(({ member }) => person(member.user)),
    labels: row.labels.map(({ label }) => label),
    claim: row.claim
      ? {
          user: person(row.claim.member.user),
          viaGrantId: row.claim.viaGrantId,
          expiresAt: row.claim.expiresAt.toISOString(),
        }
      : null,
    stale: isIssueStale(
      {
        status: row.status,
        lastActivityAt: laterOf(row.statusChangedAt, last?.createdAt),
      },
      now,
    ),
    lastUpdate: last
      ? {
          kind: last.kind,
          summary: last.summary,
          createdAt: last.createdAt.toISOString(),
          actor: last.actor ? person(last.actor) : null,
        }
      : null,
    statusChangedAt: row.statusChangedAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toIssueDetail(row: IssueDetailRow, now: Date): IssueDetail {
  const projectKey = row.project.key;
  return {
    ...toIssueSummary(row, now),
    bodyMd: row.bodyMd,
    children: row.children.map((child) => ({
      ...child,
      key: issueKey(projectKey, child.number),
    })),
    createdBy: person(row.creator),
    createdAt: row.createdAt.toISOString(),
  };
}
