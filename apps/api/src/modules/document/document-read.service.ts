import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { checkDocument, renderPlanningAiMd } from '@polaris/doc-model';
import {
  DOC_SCHEMA_VERSION,
  type DocumentContent,
  type DocumentVersionParam,
  ErrorCode,
  PlanningKind,
  type ProjectParam,
} from '@polaris/schema';
import * as Y from 'yjs';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import { Database, type TenantClient } from '@/infra/prisma/index.ts';
import { DocumentContentService } from '@/modules/document/document-content.service.ts';
import { documentHash } from '@/modules/document/document-hash.ts';
import { LiveDocuments } from '@/modules/document/live-documents.ts';
import {
  type CachedPlanningRender,
  PlanningRenderCache,
} from '@/modules/document/planning-render-cache.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

const DOCUMENT_NOT_FOUND = '문서를 찾을 수 없습니다.';
const UNREADABLE_DOCUMENT = '저장된 문서 내용을 읽을 수 없습니다.';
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

interface PlanningDocReadRow {
  id: string;
  type: string;
  updatedAt: Date;
  content: {
    contentHash: string | null;
    updatedAt: Date;
    state?: Uint8Array;
  } | null;
}

async function findPlanningDocRow(
  tenant: TenantClient,
  projectId: string,
  documentId: string,
  includeState: boolean,
): Promise<PlanningDocReadRow | null> {
  return tenant.document.findFirst({
    where: {
      id: documentId,
      projectId,
      deletedAt: null,
      type: { in: [...PLANNING_ORDER] },
    },
    select: {
      id: true,
      type: true,
      updatedAt: true,
      content: {
        select: includeState
          ? { contentHash: true, updatedAt: true, state: true }
          : { contentHash: true, updatedAt: true },
      },
    },
  });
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

function decodeState(state: Uint8Array, kind: PlanningKind): DocumentContent {
  const doc = new Y.Doc();
  try {
    Y.applyUpdate(doc, state);
    const check = checkDocument(doc, kind);
    if (!check.ok) {
      throw new AppError(
        ErrorCode.ServerInternal,
        HttpStatus.INTERNAL_SERVER_ERROR,
        UNREADABLE_DOCUMENT,
      );
    }
    return check.content;
  } finally {
    doc.destroy();
  }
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
    const openDoc = this.live.open(documentId);
    const includeState = openDoc === null && !this.renderCache.has(documentId);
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
    const rendered = await this.resolveRender(
      { workspaceId: actor.workspaceId, projectId: project.id },
      docRow,
      kind,
      openDoc,
    );
    return {
      documentId: docRow.id,
      projectKey: project.key,
      kind,
      rev: rendered.rev,
      updatedAt: (docRow.content?.updatedAt ?? docRow.updatedAt).toISOString(),
      anchorCount: rendered.anchorCount,
      markdown: rendered.markdown,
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
  ): Promise<{ state: Uint8Array; contentHash: string | null } | null> {
    if (docRow.content?.state !== undefined) {
      return {
        state: docRow.content.state,
        contentHash: docRow.content.contentHash,
      };
    }
    return this.db.tenant(workspaceId).documentContent.findUnique({
      where: { documentId: docRow.id },
      select: { state: true, contentHash: true },
    });
  }

  private async resolveRender(
    scope: { workspaceId: string; projectId: string },
    docRow: PlanningDocReadRow,
    kind: PlanningKind,
    openDoc: Y.Doc | null,
  ): Promise<CachedPlanningRender> {
    if (openDoc) {
      const liveRender = this.readLiveRender(docRow.id, openDoc, kind);
      if (liveRender) {
        return liveRender;
      }
    }
    if (docRow.content === null) {
      const seeded = await this.contents.ensureInitialPlanningContent({
        workspaceId: scope.workspaceId,
        projectId: scope.projectId,
        documentId: docRow.id,
        documentType: kind,
      });
      return this.renderFromContent(docRow.id, seeded ?? EMPTY_CONTENT, kind);
    }
    const cached = this.renderCache.get(docRow.id, docRow.content.contentHash);
    if (cached) {
      return cached;
    }
    const stored = await this.resolveStoredContent(scope.workspaceId, docRow);
    const content = stored ? decodeState(stored.state, kind) : EMPTY_CONTENT;
    return this.renderFromContent(
      docRow.id,
      content,
      kind,
      stored?.contentHash ?? null,
    );
  }
}
