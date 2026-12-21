import {
  commentPlainText,
  type InboxItem,
  type InboxTarget,
  InboxTargetType,
  PlanningKind,
} from '@polaris/schema';
import type { InboxKind } from '@/infra/prisma/index.ts';

const DOCUMENT_SELECT = {
  select: { id: true, type: true, project: { select: { key: true } } },
} as const;

/** 목록 한 행이 읽는 칸 */
export const INBOX_ITEM_SELECT = {
  id: true,
  kind: true,
  createdAt: true,
  resolvedAt: true,
  actor: { select: { id: true, name: true } },
  versionApproval: {
    select: { version: { select: { label: true, document: DOCUMENT_SELECT } } },
  },
  commentMessage: {
    select: {
      bodyMd: true,
      thread: {
        select: { id: true, targetLabel: true, document: DOCUMENT_SELECT },
      },
    },
  },
} as const;

interface DocumentRow {
  id: string;
  type: string;
  project: { key: string };
}

interface InboxItemRow {
  id: string;
  kind: InboxKind;
  createdAt: Date;
  resolvedAt: Date | null;
  actor: { id: string; name: string } | null;
  versionApproval: { version: { label: string; document: DocumentRow } } | null;
  commentMessage: {
    bodyMd: string;
    thread: {
      id: string;
      targetLabel: string | null;
      document: DocumentRow | null;
    };
  } | null;
}

function documentOf(document: DocumentRow) {
  return {
    projectKey: document.project.key,
    documentId: document.id,
    documentKind: PlanningKind.parse(document.type),
  };
}

/** 원천 칸은 CHECK(kind에 맞는 하나)로 늘 채워져 있다 */
function targetOf(row: InboxItemRow): InboxTarget {
  const version = row.versionApproval?.version;
  if (version) {
    return {
      type: InboxTargetType.Version,
      ...documentOf(version.document),
      label: version.label,
    };
  }
  const message = row.commentMessage;
  if (message?.thread.document) {
    return {
      type: InboxTargetType.Comment,
      ...documentOf(message.thread.document),
      threadId: message.thread.id,
      targetLabel: message.thread.targetLabel,
      excerpt: commentPlainText(message.bodyMd),
    };
  }
  throw new Error(`받은함 행 ${row.id}에 원천이 없다`);
}

/** 행 → API 항목 */
export function toInboxItem(row: InboxItemRow): InboxItem {
  return {
    id: row.id,
    kind: row.kind,
    actor: row.actor,
    target: targetOf(row),
    createdAt: row.createdAt.toISOString(),
    resolvedAt: row.resolvedAt?.toISOString() ?? null,
  };
}
