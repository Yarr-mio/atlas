import { Inject, Injectable } from '@nestjs/common';
import {
  AnchorKind,
  type LinkIncoming,
  type LinkIncomingList,
  LinkKind,
  type LinkTarget,
  LinkTargetKind,
  type LinkTargetList,
  type LinkTargetLookup,
  type LinkTargetQuery,
  PlanningKind,
  type StoredAnchorKind,
} from '@polaris/schema';
import { Database } from '@/infra/prisma/index.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import {
  WorkspaceAccess,
  type WorkspaceActor,
} from '@/modules/workspace/workspace-access.service.ts';

/** 후보 목록 한 번에 보이는 최대 수. 더 찾으려면 검색어를 좁힌다 */
export const LINK_TARGET_SEARCH_LIMIT = 50;

const INSENSITIVE = 'insensitive' as const;

/** 연결 대상으로 보여 줄 anchor 칸(link-review도 쓴다) */
export const TARGET_SELECT = {
  documentId: true,
  itemKey: true,
  kind: true,
  label: true,
  code: true,
  deleted: true,
  document: { select: { type: true } },
} as const;

/** 개발 문서 anchor는 documentId · document가 비어 있다 */
export interface TargetRow {
  documentId: string | null;
  itemKey: string;
  kind: StoredAnchorKind;
  label: string;
  code: string | null;
  deleted: boolean;
  document: { type: string } | null;
}

/** 기획 문서 항목이면 연결 대상, 개발 문서 · 고정 문서 항목 anchor면 null */
export function toTarget({
  document,
  documentId,
  kind,
  ...row
}: TargetRow): LinkTarget | null {
  const documentKind = PlanningKind.safeParse(document?.type);
  const itemKind = AnchorKind.safeParse(kind);
  return documentKind.success && itemKind.success && documentId !== null
    ? {
        ...row,
        kind: itemKind.data,
        documentId,
        documentKind: documentKind.data,
      }
    : null;
}

export function toTargets(rows: readonly TargetRow[]): LinkTarget[] {
  return rows.flatMap((row) => toTarget(row) ?? []);
}

/** 들어온 연결 한 줄. 두 끝이 모두 기획 문서 항목일 때만 */
function toIncoming(row: {
  target: { documentId: string | null; itemKey: string } | null;
  source: TargetRow;
}): LinkIncoming[] {
  const source = toTarget(row.source);
  if (source === null || !row.target || row.target.documentId === null) {
    return [];
  }
  const { documentId, itemKey } = row.target;
  return [{ target: { documentId, itemKey }, source }];
}

function nameFilter(q: string | undefined) {
  return q
    ? {
        OR: [
          { label: { contains: q, mode: INSENSITIVE } },
          { code: { contains: q, mode: INSENSITIVE } },
        ],
      }
    : {};
}

/**
 * `＋ 연결 추가` 후보(TR-1): 같은 프로젝트에 투영된 항목(anchor)만 고른다(W03 브리핑 결정).
 * 팀원은 다 보므로 권한으로 거르지 않는다(DEC-04). 테넌트 범위 클라이언트라 다른 팀 항목은 보이지 않는다
 */
@Injectable()
export class LinkTargetService {
  private readonly db: Database;
  private readonly access: WorkspaceAccess;
  private readonly projects: ProjectService;

  constructor(
    @Inject(Database) db: Database,
    @Inject(WorkspaceAccess) access: WorkspaceAccess,
    @Inject(ProjectService) projects: ProjectService,
  ) {
    this.db = db;
    this.access = access;
    this.projects = projects;
  }

  private async scope(userId: string, ws: string, key: string) {
    const actor: WorkspaceActor = await this.access.actorFor(ws, userId);
    const project = await this.projects.find(actor, key);
    const tenant = this.db.tenant(actor.workspaceId);
    return { anchors: tenant.anchor, links: tenant.link, project };
  }

  /** 살아 있는 항목을 유형 · 이름 · 코드로 찾는다 */
  async search(
    userId: string,
    ws: string,
    key: string,
    { kind, q }: LinkTargetQuery,
  ): Promise<LinkTargetList> {
    const { anchors, project } = await this.scope(userId, ws, key);
    const rows = await anchors.findMany({
      where: {
        deleted: false,
        kind: kind ?? { in: LinkTargetKind.options },
        document: { projectId: project.id, deletedAt: null },
        ...nameFilter(q),
      },
      orderBy: [{ code: { sort: 'asc', nulls: 'last' } }, { label: 'asc' }],
      take: LINK_TARGET_SEARCH_LIMIT,
      select: TARGET_SELECT,
    });
    return { items: toTargets(rows) };
  }

  /** 연결 목록이 가리키는 대상의 이름 · 코드 · 삭제 여부(TR-5). 투영에 없는 대상은 빠진다 */
  async lookup(
    userId: string,
    ws: string,
    key: string,
    { items }: LinkTargetLookup,
  ): Promise<LinkTargetList> {
    if (items.length === 0) {
      return { items: [] };
    }
    const { anchors, project } = await this.scope(userId, ws, key);
    const rows = await anchors.findMany({
      where: { OR: items, document: { projectId: project.id } },
      select: TARGET_SELECT,
    });
    return { items: toTargets(rows) };
  }

  /**
   * 그 항목들을 가리키는 추적 연결의 출발 항목(TR-3 근거 행 · POL-13 끊길 연결). 연결은 출발 문서에 있어
   * 투영본에서 읽는다. 지운 출발 항목은 deleted와 마지막 이름 · 코드로 남기고(TR-5), 지운 문서에서 온 연결은 뺀다
   */
  async incoming(
    userId: string,
    ws: string,
    key: string,
    { items }: LinkTargetLookup,
  ): Promise<LinkIncomingList> {
    if (items.length === 0) {
      return { items: [] };
    }
    const { links, project } = await this.scope(userId, ws, key);
    const rows = await links.findMany({
      where: {
        kind: LinkKind.enum.trace,
        target: { OR: items, document: { projectId: project.id } },
        source: { document: { projectId: project.id, deletedAt: null } },
      },
      orderBy: { updatedAt: 'asc' },
      select: {
        target: { select: { documentId: true, itemKey: true } },
        source: { select: TARGET_SELECT },
      },
    });
    return { items: rows.flatMap(toIncoming) };
  }
}
