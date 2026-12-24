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
import { Database } from '@/infra/prisma/index.ts';
import { DocumentContentService } from '@/modules/document/document-content.service.ts';
import { documentHash } from '@/modules/document/document-hash.ts';
import { LiveDocuments } from '@/modules/document/live-documents.ts';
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
    const docRow = await tenant.document.findFirst({
      where: {
        id: documentId,
        projectId: project.id,
        deletedAt: null,
        type: { in: [...PLANNING_ORDER] },
      },
      select: {
        id: true,
        type: true,
        updatedAt: true,
        content: {
          select: { state: true, contentHash: true, updatedAt: true },
        },
      },
    });
    if (!docRow) {
      throw notFoundError(DOCUMENT_NOT_FOUND);
    }
    const kind = PlanningKind.parse(docRow.type);
    const { content, rev } = await this.resolveContent(
      { workspaceId: actor.workspaceId, projectId: project.id },
      docRow,
      kind,
    );
    const rendered = renderPlanningAiMd(content, kind);
    return {
      documentId: docRow.id,
      projectKey: project.key,
      kind,
      rev,
      updatedAt: (docRow.content?.updatedAt ?? docRow.updatedAt).toISOString(),
      anchorCount: rendered.sections.length,
      markdown: rendered.markdown,
    };
  }

  private async resolveContent(
    scope: { workspaceId: string; projectId: string },
    docRow: {
      id: string;
      content: { state: Uint8Array; contentHash: string | null } | null;
    },
    kind: PlanningKind,
  ): Promise<{ content: DocumentContent; rev: string }> {
    const openDoc = this.live.open(docRow.id);
    if (openDoc) {
      const checked = checkDocument(openDoc, kind);
      if (checked.ok) {
        return {
          content: checked.content,
          rev: documentHash(checked.content),
        };
      }
    }
    if (docRow.content === null) {
      const seeded = await this.contents.ensureInitialPlanningContent({
        workspaceId: scope.workspaceId,
        projectId: scope.projectId,
        documentId: docRow.id,
        documentType: kind,
      });
      const content = seeded ?? EMPTY_CONTENT;
      return { content, rev: documentHash(content) };
    }
    const content = decodeState(docRow.content.state, kind);
    const rev = docRow.content.contentHash ?? documentHash(content);
    return { content, rev };
  }
}
