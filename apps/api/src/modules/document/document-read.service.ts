import { Inject, Injectable } from '@nestjs/common';
import { checkDocument, renderPlanningAiMd } from '@polaris/doc-model';
import {
  DOC_SCHEMA_VERSION,
  type DocumentContent,
  type DocumentVersionParam,
  PlanningKind,
  type ProjectParam,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { notFoundError } from '@/common/errors/app-error.ts';
import { Database } from '@/infra/prisma/index.ts';
import { DocumentContentService } from '@/modules/document/document-content.service.ts';
import { documentHash } from '@/modules/document/document-hash.ts';
import {
  decodePlanningState,
  findPlanningDocRow,
  type PlanningDocReadRow,
} from '@/modules/document/document-read-helpers.ts';
import { LiveDocuments } from '@/modules/document/live-documents.ts';
import {
  type CachedPlanningRender,
  PlanningRenderCache,
} from '@/modules/document/planning-render-cache.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

const DOCUMENT_NOT_FOUND = '문서를 찾을 수 없습니다.';
const PLANNING_ORDER: readonly PlanningKind[] = PlanningKind.options;

const EMPTY_CONTENT: DocumentContent = {
  meta: { schemaVersion: DOC_SCHEMA_VERSION },
  items: {},
  links: {},
};

export interface PlanningDocumentSummary {
  id: string;
  kind: PlanningKind;
  owner: { id: string; name: string } | null;
  currentVersionLabel: string | null;
  currentApproved: boolean;
  rev: string | null;
  updatedAt: string;
}

export interface PlanningDocumentReading {
  documentId: string;
  projectKey: string;
  kind: PlanningKind;
  rev: string;
  updatedAt: string;
  anchorCount: number;
  markdown: string;
}

interface PlanningDocListRow {
  id: string;
  type: string;
  updatedAt: Date;
  owner: { user: { id: string; name: string } } | null;
  currentVersion: { label: string; approvals: { id: string }[] } | null;
  content: { contentHash: string | null; updatedAt: Date } | null;
}

function toPlanningSummary(row: PlanningDocListRow): PlanningDocumentSummary {
  const version = row.currentVersion;
  const content = row.content;
  const approvals = version ? version.approvals : [];
  const lastUpdated = content ? content.updatedAt : row.updatedAt;
  return {
    id: row.id,
    kind: PlanningKind.parse(row.type),
    owner: row.owner ? row.owner.user : null,
    currentVersionLabel: version ? version.label : null,
    currentApproved: approvals.length > 0,
    rev: content ? content.contentHash : null,
    updatedAt: lastUpdated.toISOString(),
  };
}

export const DOCUMENT_READ_ACCESS = Symbol('DOCUMENT_READ_ACCESS');

export interface DocumentReadAccess {
  db: Database;
  access: WorkspaceAccess;
  projects: ProjectService;
}

/** 기획 문서 목록 · AI용 Markdown 읽기(MCP W14-03 전용, 테넌트 범위) */
@Injectable()
export class DocumentReadService {
  private readonly db: Database;
  private readonly access: WorkspaceAccess;
  private readonly projects: ProjectService;
  private readonly live: LiveDocuments;
  private readonly contents: DocumentContentService;
  private readonly renderCache = new PlanningRenderCache();

  constructor(
    @Inject(DOCUMENT_READ_ACCESS) scope: DocumentReadAccess,
    @Inject(LiveDocuments) live: LiveDocuments,
    @Inject(DocumentContentService) contents: DocumentContentService,
  ) {
    this.db = scope.db;
    this.access = scope.access;
    this.projects = scope.projects;
    this.live = live;
    this.contents = contents;
  }

  async listPlanningDocuments(
    userId: string,
    { ws, projectKey }: ProjectParam,
  ): Promise<PlanningDocumentSummary[]> {
    const actor = await this.access.actorFor(ws, userId);
    const project = await this.projects.find(actor, projectKey);
    const rows = await this.db.tenant(actor.workspaceId).document.findMany({
      where: {
        projectId: project.id,
        deletedAt: null,
        type: { in: [...PLANNING_ORDER] },
      },
      select: {
        id: true,
        type: true,
        updatedAt: true,
        owner: { select: { user: { select: { id: true, name: true } } } },
        currentVersion: {
          select: {
            label: true,
            approvals: {
              where: { revokedAt: null },
              take: 1,
              select: { id: true },
            },
          },
        },
        content: { select: { contentHash: true, updatedAt: true } },
      },
    });
    return rows
      .map(toPlanningSummary)
      .sort(
        (a, b) =>
          PLANNING_ORDER.indexOf(a.kind) - PLANNING_ORDER.indexOf(b.kind),
      );
  }

  async readPlanningDocument(
    userId: string,
    { ws, projectKey, documentId }: DocumentVersionParam,
  ): Promise<PlanningDocumentReading> {
    const actor = await this.access.actorFor(ws, userId);
    const project = await this.projects.find(actor, projectKey);
    const tenant = this.db.tenant(actor.workspaceId);
    const includeState =
      this.live.open(documentId) === null && !this.renderCache.has(documentId);
    const docRow = await findPlanningDocRow(
      tenant,
      project.id,
      documentId,
      includeState,
    );
    if (!docRow) {
      throw notFoundError(DOCUMENT_NOT_FOUND);
    }
    const kind = PlanningKind.parse(docRow.type);
    const resolved = await this.resolveRender(
      { workspaceId: actor.workspaceId, projectId: project.id },
      docRow,
      kind,
    );
    return {
      documentId: docRow.id,
      projectKey: project.key,
      kind,
      rev: resolved.render.rev,
      updatedAt: resolved.updatedAt.toISOString(),
      anchorCount: resolved.render.anchorCount,
      markdown: resolved.render.markdown,
    };
  }

  private renderFromContent(
    documentId: string,
    content: DocumentContent,
    kind: PlanningKind,
    knownHash: string | null = null,
  ): CachedPlanningRender {
    const rendered = renderPlanningAiMd(content, kind);
    const entry: CachedPlanningRender = {
      rev: knownHash ?? documentHash(content),
      anchorCount: rendered.sections.length,
      markdown: rendered.markdown,
    };
    this.renderCache.set(documentId, entry);
    return entry;
  }

  private readLiveRender(
    documentId: string,
    openDoc: Y.Doc,
    kind: PlanningKind,
  ): CachedPlanningRender | null {
    return this.renderCache.readLive(documentId, openDoc, () => {
      const checked = checkDocument(openDoc, kind);
      return checked.ok
        ? this.renderFromContent(documentId, checked.content, kind)
        : null;
    });
  }

  private async resolveStoredContent(
    workspaceId: string,
    docRow: PlanningDocReadRow,
  ): Promise<{
    state: Uint8Array;
    contentHash: string | null;
    updatedAt: Date;
  } | null> {
    if (docRow.content?.state !== undefined) {
      return {
        state: docRow.content.state,
        contentHash: docRow.content.contentHash,
        updatedAt: docRow.content.updatedAt,
      };
    }
    return this.db.tenant(workspaceId).documentContent.findUnique({
      where: { documentId: docRow.id },
      select: { state: true, contentHash: true, updatedAt: true },
    });
  }

  private async resolveStoredRender(
    workspaceId: string,
    docRow: PlanningDocReadRow,
    kind: PlanningKind,
  ): Promise<{ render: CachedPlanningRender; updatedAt: Date }> {
    const contentRow = docRow.content!;
    const cached = this.renderCache.get(docRow.id, contentRow.contentHash);
    if (cached) {
      return { render: cached, updatedAt: contentRow.updatedAt };
    }
    const stored = await this.resolveStoredContent(workspaceId, docRow);
    const content = stored
      ? decodePlanningState(stored.state, kind)
      : EMPTY_CONTENT;
    return {
      render: this.renderFromContent(
        docRow.id,
        content,
        kind,
        stored?.contentHash ?? null,
      ),
      updatedAt: stored?.updatedAt ?? contentRow.updatedAt,
    };
  }

  private async resolveRender(
    scope: { workspaceId: string; projectId: string },
    docRow: PlanningDocReadRow,
    kind: PlanningKind,
  ): Promise<{ render: CachedPlanningRender; updatedAt: Date }> {
    const rowUpdatedAt = docRow.content?.updatedAt ?? docRow.updatedAt;
    // DB 조회 중 열린 라이브 문서를 놓치지 않도록 매번 다시 확인한다
    const openDoc = this.live.open(docRow.id);
    const liveRender = openDoc
      ? this.readLiveRender(docRow.id, openDoc, kind)
      : null;
    if (liveRender) {
      return { render: liveRender, updatedAt: rowUpdatedAt };
    }
    if (docRow.content === null) {
      const seeded = await this.contents.ensureInitialPlanningContent({
        workspaceId: scope.workspaceId,
        projectId: scope.projectId,
        documentId: docRow.id,
        documentType: kind,
      });
      return {
        render: this.renderFromContent(
          docRow.id,
          seeded ?? EMPTY_CONTENT,
          kind,
        ),
        updatedAt: rowUpdatedAt,
      };
    }
    return this.resolveStoredRender(scope.workspaceId, docRow, kind);
  }
}
