import {
  commentPlainText,
  InboxKind,
  issueKey,
  type InboxItem,
  type InboxTarget,
  InboxTargetType,
  PlanningKind,
  qaBugKey,
  qaCaseKey,
  StoredDocumentType,
} from '@polaris/schema';
import type { NoticeAnchors } from '@/modules/change-notice/notice-anchors.ts';
import {
  CHANGE_NOTICE_SELECT,
  type ChangeNoticeRow,
  toPlanChangeTarget,
} from '@/modules/change-notice/plan-change-target.ts';

const DOCUMENT_SELECT = {
  select: {
    id: true,
    type: true,
    devDocId: true,
    deletedAt: true,
    project: { select: { key: true } },
  },
} as const;

const ISSUE_SELECT = {
  select: {
    number: true,
    title: true,
    deletedAt: true,
    project: { select: { key: true } },
  },
} as const;

/** 목록 한 행이 읽는 칸 */
export const INBOX_ITEM_SELECT = {
  id: true,
  kind: true,
  createdAt: true,
  resolvedAt: true,
  actor: { select: { id: true, name: true } },
  versionApproval: {
    select: {
      revokeReason: true,
      version: { select: { label: true, document: DOCUMENT_SELECT } },
    },
  },
  commentMessage: {
    select: {
      bodyMd: true,
      thread: {
        select: {
          id: true,
          targetLabel: true,
          document: DOCUMENT_SELECT,
          issue: ISSUE_SELECT,
        },
      },
    },
  },
  issue: ISSUE_SELECT,
  statusUpdate: { select: { id: true, summary: true, issue: ISSUE_SELECT } },
  qaCase: {
    select: {
      id: true,
      seq: true,
      name: true,
      project: { select: { key: true } },
    },
  },
  changeNotice: { select: CHANGE_NOTICE_SELECT },
  bugReport: {
    select: {
      id: true,
      seq: true,
      title: true,
      urgent: true,
      project: { select: { key: true } },
    },
  },
} as const;

interface DocumentRow {
  id: string;
  type: string;
  devDocId: string | null;
  deletedAt: Date | null;
  project: { key: string };
}

interface IssueRow {
  number: number;
  title: string;
  deletedAt: Date | null;
  project: { key: string };
}

export interface InboxItemRow {
  id: string;
  kind: InboxKind;
  createdAt: Date;
  resolvedAt: Date | null;
  actor: { id: string; name: string } | null;
  versionApproval: {
    revokeReason: string | null;
    version: { label: string; document: DocumentRow };
  } | null;
  commentMessage: {
    bodyMd: string;
    thread: {
      id: string;
      targetLabel: string | null;
      document: DocumentRow | null;
      issue: IssueRow | null;
    };
  } | null;
  issue: IssueRow | null;
  statusUpdate: { id: string; summary: string; issue: IssueRow } | null;
  qaCase: {
    id: string;
    seq: number;
    name: string;
    project: { key: string };
  } | null;
  changeNotice: ChangeNoticeRow | null;
  bugReport: {
    id: string;
    seq: number;
    title: string;
    urgent: boolean;
    project: { key: string };
  } | null;
}

interface IssueTargetExtra {
  summary: string | null;
  entryId: string | null;
}

/** 이슈 담당 지정(issue) · 인계 받음(status_update) · 이슈 댓글 멘션은 그 이슈로 간다(W13). 휴지통 이슈는 deleted */
function issueTargetOf(
  issue: IssueRow,
  { summary, entryId }: IssueTargetExtra,
): InboxTarget {
  return {
    type: InboxTargetType.Issue,
    projectKey: issue.project.key,
    issueNumber: issue.number,
    issueKey: issueKey(issue.project.key, issue.number),
    title: issue.title,
    summary,
    entryId,
    deleted: issue.deletedAt !== null,
  };
}

/** 버전 승인은 기획 문서에만 있다 */
function documentOf(document: DocumentRow) {
  return {
    projectKey: document.project.key,
    documentId: document.id,
    documentKind: PlanningKind.parse(document.type),
  };
}

/** 멘션은 기획 문서와 개발 문서 본문(W11-07)의 대화. 개발 문서면 주소의 개발 문서 id. 휴지통 문서는 deleted */
function commentDocumentOf(document: DocumentRow) {
  return {
    projectKey: document.project.key,
    documentId: document.id,
    documentKind: StoredDocumentType.parse(document.type),
    devDocId: document.devDocId,
    deleted: document.deletedAt !== null,
  };
}

/** 승인 취소 항목에만 취소 이유를 싣는다(CD-33). 승인 항목은 뒤에 취소돼도 그대로다 */
function revokeReasonOf({ kind, versionApproval }: InboxItemRow): {
  revokeReason?: string;
} {
  const reason = versionApproval?.revokeReason;
  return kind === InboxKind.enum.version_approval_revoked && reason
    ? { revokeReason: reason }
    : {};
}

/** 원천 칸은 CHECK(kind에 맞는 하나)로 늘 채워져 있다 */
function targetOf(row: InboxItemRow): InboxTarget {
  const version = row.versionApproval?.version;
  if (version) {
    return {
      type: InboxTargetType.Version,
      ...documentOf(version.document),
      label: version.label,
      ...revokeReasonOf(row),
    };
  }
  const message = row.commentMessage;
  if (message?.thread.document) {
    return {
      type: InboxTargetType.Comment,
      ...commentDocumentOf(message.thread.document),
      threadId: message.thread.id,
      targetLabel: message.thread.targetLabel,
      excerpt: commentPlainText(message.bodyMd),
    };
  }
  if (message?.thread.issue) {
    return issueTargetOf(message.thread.issue, {
      summary: commentPlainText(message.bodyMd),
      entryId: message.thread.id,
    });
  }
  if (row.issue) {
    return issueTargetOf(row.issue, { summary: null, entryId: null });
  }
  if (row.statusUpdate) {
    return issueTargetOf(row.statusUpdate.issue, {
      summary: row.statusUpdate.summary,
      entryId: row.statusUpdate.id,
    });
  }
  const qaTarget = qaOrBugTarget(row);
  if (qaTarget) {
    return qaTarget;
  }
  throw new Error(`받은함 행 ${row.id}에 원천이 없다`);
}

function qaOrBugTarget(row: InboxItemRow): InboxTarget | null {
  if (row.qaCase) {
    return qaCaseTargetOf(row.qaCase);
  }
  if (row.bugReport) {
    return qaBugTargetOf(row.bugReport);
  }
  return null;
}

function qaBugTargetOf(
  bug: NonNullable<InboxItemRow['bugReport']>,
): InboxTarget {
  return {
    type: InboxTargetType.QaBug,
    projectKey: bug.project.key,
    bugReportId: bug.id,
    seq: bug.seq,
    bugKey: qaBugKey(bug.seq),
    title: bug.title,
    urgent: bug.urgent,
  };
}

function qaCaseTargetOf(
  qaCase: NonNullable<InboxItemRow['qaCase']>,
): InboxTarget {
  return {
    type: InboxTargetType.QaCase,
    projectKey: qaCase.project.key,
    qaCaseId: qaCase.id,
    seq: qaCase.seq,
    qaCaseKey: qaCaseKey(qaCase.seq),
    name: qaCase.name,
  };
}

/** 행 → API 항목 */
export function toInboxItem(
  row: InboxItemRow,
  anchors: NoticeAnchors,
): InboxItem {
  return {
    id: row.id,
    kind: row.kind,
    actor: row.actor,
    target: row.changeNotice
      ? toPlanChangeTarget(row.changeNotice, anchors)
      : targetOf(row),
    createdAt: row.createdAt.toISOString(),
    resolvedAt: row.resolvedAt?.toISOString() ?? null,
  };
}
