import { Inject, Injectable } from '@nestjs/common';
import {
  DEV_DOC_HISTORY_LIMIT,
  type DevDocHistory,
  type DevDocHistoryEntry,
  type DevDocParam,
  DocumentChangeSummary,
  MarkdownVariant,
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
  actors: {
    select: { user: { select: { id: true, name: true } } },
    orderBy: { id: 'asc' },
  },
} as const;

interface ChangeRow {
  id: string;
  createdAt: Date;
  summary: unknown;
  document: { variant: string | null };
  actors: { user: { id: string; name: string } }[];
}

function toEntry(row: ChangeRow): DevDocHistoryEntry {
  return {
    id: row.id,
    at: row.createdAt.toISOString(),
    variant: MarkdownVariant.parse(row.document.variant),
    actors: row.actors.map(({ user }) => ({
      userId: user.id,
      name: user.name,
      via: null,
    })),
    sections: DocumentChangeSummary.parse(row.summary).sections,
  };
}

/** 이력 탭(D-12 · D02): 사람용 · AI용 두 본문의 L2 저장 묶음을 최근 것부터 */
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
      where: {
        document: {
          devDocId: devDoc.id,
          variant: { in: MarkdownVariant.options },
        },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: DEV_DOC_HISTORY_LIMIT,
      select: CHANGE_SELECT,
    });
    return { items: rows.map(toEntry) };
  }
}
