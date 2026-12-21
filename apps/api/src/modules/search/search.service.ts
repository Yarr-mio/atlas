import { Inject, Injectable } from '@nestjs/common';
import {
  PlanningKind,
  type SearchQuery,
  type SearchResult,
} from '@polaris/schema';
import { Database } from '@/infra/prisma/index.ts';
import {
  type DocumentSearchRow,
  groupHits,
  matchingPlanningKinds,
  SEARCH_GROUP_LIMIT,
} from '@/modules/search/search-hits.ts';
import {
  WorkspaceAccess,
  type WorkspaceActor,
} from '@/modules/workspace/workspace-access.service.ts';

/** ⌘K 검색(IA-6 · P-8): 팀원이 볼 수 있는 팀 안 기획 문서 · 그 안 항목 · 개발 문서(W11-06). 지운 문서 · 프로젝트는 빼고 지금 프로젝트를 먼저 묶는다 */
@Injectable()
export class SearchService {
  private readonly db: Database;
  private readonly access: WorkspaceAccess;

  constructor(
    @Inject(Database) db: Database,
    @Inject(WorkspaceAccess) access: WorkspaceAccess,
  ) {
    this.db = db;
    this.access = access;
  }

  async search(
    userId: string,
    ws: string,
    { q, project }: SearchQuery,
  ): Promise<SearchResult> {
    const actor = await this.access.actorFor(ws, userId);
    const input = {
      workspaceId: actor.workspaceId,
      query: q,
      currentProjectKey: project ?? null,
      limit: SEARCH_GROUP_LIMIT,
    };
    const [documents, devDocs, anchors] = await Promise.all([
      this.planningDocuments(actor, q),
      this.db.searchDevDocs(input),
      this.db.searchAnchors(input),
    ]);
    return groupHits(project, { documents, devDocs, anchors });
  }

  private async planningDocuments(
    actor: WorkspaceActor,
    query: string,
  ): Promise<DocumentSearchRow[]> {
    const kinds = matchingPlanningKinds(query);
    if (kinds.length === 0) {
      return [];
    }
    const rows = await this.db.tenant(actor.workspaceId).document.findMany({
      where: {
        type: { in: kinds },
        deletedAt: null,
        project: { deletedAt: null },
      },
      orderBy: [{ project: { key: 'asc' } }, { type: 'asc' }],
      select: {
        id: true,
        type: true,
        project: { select: { key: true, name: true } },
      },
    });
    return rows.map((row) => ({ ...row, type: PlanningKind.parse(row.type) }));
  }
}
