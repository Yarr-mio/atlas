import { type InboxItem, PlanningKind } from '@polaris/schema';
import type { InboxKind } from '@/infra/prisma/index.ts';

/** 목록 한 행이 읽는 칸 */
export const INBOX_ITEM_SELECT = {
  id: true,
  kind: true,
  createdAt: true,
  resolvedAt: true,
  actor: { select: { id: true, name: true } },
  versionApproval: {
    select: {
      version: {
        select: {
          label: true,
          document: {
            select: {
              id: true,
              type: true,
              project: { select: { key: true } },
            },
          },
        },
      },
    },
  },
} as const;

interface InboxItemRow {
  id: string;
  kind: InboxKind;
  createdAt: Date;
  resolvedAt: Date | null;
  actor: { id: string; name: string } | null;
  versionApproval: {
    version: {
      label: string;
      document: { id: string; type: string; project: { key: string } };
    };
  } | null;
}

/** 행 → API 항목. 원천 칸은 CHECK(kind에 맞는 하나)로 늘 채워져 있다 */
export function toInboxItem(row: InboxItemRow): InboxItem {
  const version = row.versionApproval?.version;
  if (!version) {
    throw new Error(`받은함 행 ${row.id}에 원천이 없다`);
  }
  return {
    id: row.id,
    kind: row.kind,
    actor: row.actor,
    version: {
      projectKey: version.document.project.key,
      documentId: version.document.id,
      documentKind: PlanningKind.parse(version.document.type),
      label: version.label,
    },
    createdAt: row.createdAt.toISOString(),
    resolvedAt: row.resolvedAt?.toISOString() ?? null,
  };
}
