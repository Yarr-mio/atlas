import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  ErrorCode,
  type LinkKind,
  type LinkOrigin,
  LinkReviewReason,
  type ProjectParam,
  type StoredAnchorKind,
} from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import { Database } from '@/infra/prisma/index.ts';
import {
  needsContractReview,
  needsCsvReview,
} from '@/modules/projection/link-status.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

const ANCHOR_NOT_FOUND = '항목(anchor)을 찾을 수 없습니다.';
const INVALID_LOOKUP = 'anchorId 또는 documentId와 itemKey가 필요합니다.';
const TC_ROW_KIND = 'tc_row';

const ANCHOR_SELECT = {
  id: true,
  documentId: true,
  devDocId: true,
  itemKey: true,
  kind: true,
  label: true,
  code: true,
  deleted: true,
  reviewMark: true,
  contentHash: true,
  document: { select: { type: true, projectId: true } },
} as const;

const LINK_ROW_SELECT = {
  id: true,
  kind: true,
  origin: true,
  targetLabel: true,
  targetDevDocId: true,
  acknowledgedMark: true,
  acknowledgedHash: true,
  updatedAt: true,
  source: { select: ANCHOR_SELECT },
  target: { select: ANCHOR_SELECT },
} as const;

interface AnchorRow {
  id: string;
  documentId: string | null;
  devDocId: string | null;
  itemKey: string;
  kind: StoredAnchorKind;
  label: string;
  code: string | null;
  deleted: boolean;
  reviewMark: string | null;
  contentHash: string | null;
  document: { type: string; projectId: string } | null;
}

interface LinkJoinRow {
  id: string;
  kind: LinkKind;
  origin: LinkOrigin;
  targetLabel: string;
  targetDevDocId: string | null;
  acknowledgedMark: string | null;
  acknowledgedHash: string | null;
  updatedAt: Date;
  source: AnchorRow;
  target: AnchorRow | null;
}

export interface AnchorLinkEnd {
  anchorId: string;
  documentId: string | null;
  devDocId: string | null;
  itemKey: string;
  kind: StoredAnchorKind;
  label: string;
  code: string | null;
  deleted: boolean;
  documentType: string | null;
}

export interface AnchorLinkItem {
  linkId: string;
  kind: LinkKind;
  origin: LinkOrigin;
  broken: boolean;
  needsReview: boolean;
  reviewReasons: string[];
  acknowledgedMark: string | null;
  acknowledgedHash: string | null;
  targetLabel: string;
  targetDevDocId: string | null;
  source: AnchorLinkEnd;
  target: AnchorLinkEnd | null;
  updatedAt: string;
}

export interface AnchorLinksResult {
  anchor: AnchorLinkEnd;
  outgoing: AnchorLinkItem[];
  incoming: AnchorLinkItem[];
  tcRowBackrefs: AnchorLinkItem[];
}

export interface GetLinksQuery {
  anchorId?: string;
  documentId?: string;
  itemKey?: string;
}

function toEnd(row: AnchorRow): AnchorLinkEnd {
  return {
    anchorId: row.id,
    documentId: row.documentId,
    devDocId: row.devDocId,
    itemKey: row.itemKey,
    kind: row.kind,
    label: row.label,
    code: row.code,
    deleted: row.deleted,
    documentType: row.document?.type ?? null,
  };
}

function toLinkItem(row: LinkJoinRow): AnchorLinkItem {
  const broken = row.target === null || row.target.deleted;
  const reviewReasons: string[] = [];
  if (needsCsvReview(row, row.source, row.target)) {
    reviewReasons.push(LinkReviewReason.enum.csv_overwrite);
  }
  if (needsContractReview(row, row.source, row.target)) {
    reviewReasons.push(LinkReviewReason.enum.contract_changed);
  }
  return {
    linkId: row.id,
    kind: row.kind,
    origin: row.origin,
    broken,
    needsReview: reviewReasons.length > 0,
    reviewReasons,
    acknowledgedMark: row.acknowledgedMark,
    acknowledgedHash: row.acknowledgedHash,
    targetLabel: row.targetLabel,
    targetDevDocId: row.targetDevDocId,
    source: toEnd(row.source),
    target: row.target ? toEnd(row.target) : null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** anchorId 기준 양방향 링크 · 재검토 배지 상태 · TC 행 역참조 조회(MCP W14-03 get_links) */
@Injectable()
export class LinkQueryService {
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

  async getLinks(
    userId: string,
    { ws, projectKey }: ProjectParam,
    query: GetLinksQuery,
  ): Promise<AnchorLinksResult> {
    const actor = await this.access.actorFor(ws, userId);
    const project = await this.projects.find(actor, projectKey);
    const tenant = this.db.tenant(actor.workspaceId);
    const anchor = await this.findAnchor(tenant, project.id, query);
    const [outgoingRows, incomingRows] = await Promise.all([
      tenant.link.findMany({
        where: { sourceAnchorId: anchor.id },
        orderBy: { updatedAt: 'asc' },
        select: LINK_ROW_SELECT,
      }),
      tenant.link.findMany({
        where: { targetAnchorId: anchor.id },
        orderBy: { updatedAt: 'asc' },
        select: LINK_ROW_SELECT,
      }),
    ]);
    const outgoing = outgoingRows.map(toLinkItem);
    const incoming = incomingRows.map(toLinkItem);
    return {
      anchor: toEnd(anchor),
      outgoing,
      incoming,
      tcRowBackrefs: incoming.filter(
        (item) => (item.source.kind as string) === TC_ROW_KIND,
      ),
    };
  }

  private async findAnchor(
    tenant: ReturnType<Database['tenant']>,
    projectId: string,
    query: GetLinksQuery,
  ): Promise<AnchorRow> {
    if (!query.anchorId && !(query.documentId && query.itemKey)) {
      throw new AppError(
        ErrorCode.RequestInvalid,
        HttpStatus.BAD_REQUEST,
        INVALID_LOOKUP,
      );
    }
    const anchor = await tenant.anchor.findFirst({
      where: {
        ...(query.anchorId
          ? { id: query.anchorId }
          : { documentId: query.documentId, itemKey: query.itemKey }),
        OR: [{ document: { projectId } }, { devDoc: { projectId } }],
      },
      select: ANCHOR_SELECT,
    });
    if (!anchor) {
      throw notFoundError(ANCHOR_NOT_FOUND);
    }
    return anchor;
  }
}
