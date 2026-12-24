import { Inject, Injectable } from '@nestjs/common';
import {
  AgentGrantType,
  DEV_DOC_HISTORY_LIMIT,
  type DevDocHistory,
  type DevDocHistoryEntry,
  type DevDocParam,
  DocumentChangeSummary,
  DocumentVariant,
} from '@polaris/schema';
import {
  devDocNotFound,
  DevDocScope,
} from '@/modules/dev-doc/dev-doc-scope.ts';

const CHANGE_SELECT = {
  id: true,
  createdAt: true,
  summary: true,
  document: { select: { variant: true } },
  inverse: { select: { changeId: true, revertedAt: true } },
  actors: {
    select: {
      user: { select: { id: true, name: true } },
      viaClientName: true,
      viaGrant: { select: { grantType: true, clientName: true, name: true } },
    },
    orderBy: { id: 'asc' },
  },
} as const;

interface ChangeRow {
  id: string;
  createdAt: Date;
  summary: unknown;
  document: { variant: string | null };
  inverse: { changeId: string; revertedAt: Date | null } | null;
  actors: {
    user: { id: string; name: string };
    viaClientName: string | null;
    viaGrant: {
      grantType: AgentGrantType;
      clientName: string | null;
      name: string;
    } | null;
  }[];
}

function toEntry(row: ChangeRow): DevDocHistoryEntry {
  const { items, sections } = DocumentChangeSummary.parse(row.summary);
  return {
    id: row.id,
    at: row.createdAt.toISOString(),
    variant: DocumentVariant.parse(row.document.variant),
    actors: row.actors.map(({ user, viaClientName, viaGrant }) => ({
      userId: user.id,
      name: user.name,
      via: viaGrant
        ? viaGrant.grantType === AgentGrantType.enum.pat
          ? viaGrant.name
          : (viaGrant.clientName ?? viaGrant.name)
        : viaClientName,
    })),
    items,
    sections,
    revertible: row.inverse !== null && row.inverse.revertedAt === null,
    revertedAt: row.inverse?.revertedAt?.toISOString() ?? null,
  };
}

/** 이력 탭(D-12 · D02 · CM-6): 그 문서의 모든 본문의 L2 저장 묶음을 최근 것부터 */
@Injectable()
export class DevDocHistoryService {
  private readonly scope: DevDocScope;

  constructor(@Inject(DevDocScope) scope: DevDocScope) {
    this.scope = scope;
  }

  async list(userId: string, params: DevDocParam): Promise<DevDocHistory> {
    const { project, tenant } = await this.scope.resolve(userId, params);
    const devDoc = await tenant.devDoc.findFirst({
      where: { id: params.devDocId, projectId: project.id, deletedAt: null },
      select: { id: true },
    });
    if (!devDoc) {
      throw devDocNotFound();
    }
    const rows = await tenant.documentChange.findMany({
      where: { document: { devDocId: devDoc.id } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: DEV_DOC_HISTORY_LIMIT,
      select: CHANGE_SELECT,
    });
    return { items: rows.map(toEntry) };
  }
}
