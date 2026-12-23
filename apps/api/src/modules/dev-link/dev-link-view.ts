import {
  type DevDocKind,
  type DevDocStatus,
  type DevLinkDoc,
  type DevLinkItem,
  isFixedDevDocKind,
  LinkKind,
} from '@polaris/schema';
import { readFreeProperties } from '@/modules/dev-doc/dev-doc-free-properties.ts';

/** 항목 하나의 담당과 개발 문서로 가는 추적 연결 */
export const DEV_LINK_ITEM_SELECT = {
  itemKey: true,
  assignee: {
    select: {
      member: { select: { user: { select: { id: true, name: true } } } },
    },
  },
  outgoing: {
    where: { kind: LinkKind.enum.trace, targetDevDocId: { not: null } },
    orderBy: { id: 'asc' },
    select: {
      targetDevDocId: true,
      targetLabel: true,
      target: {
        select: {
          devDoc: {
            select: {
              id: true,
              title: true,
              fileName: true,
              kind: true,
              properties: true,
              deletedAt: true,
            },
          },
        },
      },
    },
  },
} as const;

interface DevDocRow {
  id: string;
  title: string;
  fileName: string;
  kind: DevDocKind;
  /** 자유 속성 jsonb(D-3) */
  properties: unknown;
  deletedAt: Date | null;
}

interface DevLinkRow {
  targetDevDocId: string | null;
  targetLabel: string;
  target: { devDoc: DevDocRow | null } | null;
}

export interface DevLinkItemRow {
  itemKey: string;
  assignee: { member: { user: { id: string; name: string } } } | null;
  outgoing: DevLinkRow[];
}

/** 고정 문서는 상태가 없다(CM-1) */
function statusOf(devDoc: DevDocRow): DevDocStatus | null {
  return isFixedDevDocKind(devDoc.kind)
    ? null
    : readFreeProperties(devDoc.id, devDoc.properties).status;
}

/** 영구 삭제된 문서는 링크에 남은 이름 사본만 보여 준다(E-7) */
function toDevLinkDoc(devDocId: string, row: DevLinkRow): DevLinkDoc {
  const devDoc = row.target?.devDoc;
  return devDoc
    ? {
        devDocId,
        title: devDoc.title,
        fileName: devDoc.fileName,
        status: statusOf(devDoc),
        deleted: devDoc.deletedAt !== null,
      }
    : {
        devDocId,
        title: row.targetLabel,
        fileName: row.targetLabel,
        status: null,
        deleted: true,
      };
}

/** 두 사람이 동시에 달아 겹친 연결은 한 번만(TR-1) */
function toDevDocs(links: readonly DevLinkRow[]): DevLinkDoc[] {
  const docs = new Map<string, DevLinkDoc>();
  for (const link of links) {
    if (link.targetDevDocId !== null && !docs.has(link.targetDevDocId)) {
      docs.set(link.targetDevDocId, toDevLinkDoc(link.targetDevDocId, link));
    }
  }
  return [...docs.values()];
}

export function toDevLinkItem(row: DevLinkItemRow): DevLinkItem {
  return {
    itemKey: row.itemKey,
    assignee: row.assignee?.member.user ?? null,
    devDocs: toDevDocs(row.outgoing),
  };
}
