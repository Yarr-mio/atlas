import type {
  IssueStatus,
  StatusUpdateItem,
  StatusUpdateKind,
} from '@polaris/schema';

export const STATUS_UPDATE_SELECT = {
  id: true,
  kind: true,
  summary: true,
  next: true,
  blockers: true,
  branch: true,
  commitSha: true,
  links: true,
  statusFrom: true,
  statusTo: true,
  viaGrantId: true,
  createdAt: true,
  actor: { select: { id: true, name: true } },
} as const;

export interface StatusUpdateRow {
  id: string;
  kind: StatusUpdateKind;
  summary: string;
  next: string | null;
  blockers: string | null;
  branch: string | null;
  commitSha: string | null;
  links: unknown;
  statusFrom: IssueStatus | null;
  statusTo: IssueStatus | null;
  viaGrantId: string | null;
  createdAt: Date;
  actor: { id: string; name: string } | null;
}

/** links jsonb는 문자열 배열만 읽는다(다른 값이면 버린다) */
function linksOf(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

export function toStatusUpdateItem(row: StatusUpdateRow): StatusUpdateItem {
  return {
    id: row.id,
    kind: row.kind,
    summary: row.summary,
    next: row.next,
    blockers: row.blockers,
    branch: row.branch,
    commitSha: row.commitSha,
    links: linksOf(row.links),
    statusFrom: row.statusFrom,
    statusTo: row.statusTo,
    actor: row.actor ? { userId: row.actor.id, name: row.actor.name } : null,
    viaGrantId: row.viaGrantId,
    createdAt: row.createdAt.toISOString(),
  };
}
