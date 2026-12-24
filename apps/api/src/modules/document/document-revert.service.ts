import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { checkDocument, ensureSchemaVersion } from '@polaris/doc-model';
import {
  type DocumentInverseOp,
  DocumentInversePayload,
  ErrorCode,
  type FixedDevDocKind,
  isFixedDevDocKind,
  type PlanningDocumentParam,
  type RevertDocumentChangeResult,
  type RevertiblePlanningChangeList,
  StoredDocumentType,
} from '@polaris/schema';
import * as Y from 'yjs';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import { Database, type TenantClient } from '@/infra/prisma/index.ts';
import { DocWriteMutex } from '@/modules/document/doc-write-mutex.ts';
import { documentHash } from '@/modules/document/document-hash.ts';
import {
  applyInverseOps,
  mapRevertibleRow,
} from '@/modules/document/document-inverse-ops.ts';
import { LiveDocuments } from '@/modules/document/live-documents.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

const REVERTIBLE_LIMIT = 20;
const PROJECT_NOT_FOUND = '프로젝트를 찾을 수 없습니다.';
const CHANGE_NOT_FOUND = '되돌릴 수 있는 변경 이력을 찾을 수 없습니다.';
const ALREADY_REVERTED = '이미 되돌린 변경입니다.';
const REVERT_CONFLICT = '현재 문서 상태와 충돌해 되돌릴 수 없습니다.';

export interface RevertChangeParams {
  ws: string;
  projectKey: string;
  changeId: string;
  devDocId?: string;
  documentId?: string;
}

export interface RevertChangeOptions {
  viaGrantId?: string | null;
}

interface RevertTarget {
  projectId: string;
  changeId: string;
  documentId: string;
  docType: StoredDocumentType;
  fixedKind?: FixedDevDocKind;
  dbState: Uint8Array | null;
  ops: readonly DocumentInverseOp[];
}

function assertInverseExists(
  inverse: {
    revertedAt: Date | null;
    document: {
      id: string;
      projectId: string;
      devDocId: string | null;
      deletedAt: Date | null;
    };
  } | null,
  projectId: string,
  params: { devDocId?: string; documentId?: string },
): asserts inverse is NonNullable<typeof inverse> {
  const wrongScope =
    !inverse ||
    inverse.document.projectId !== projectId ||
    inverse.document.deletedAt !== null ||
    (params.devDocId !== undefined &&
      inverse.document.devDocId !== params.devDocId) ||
    (params.documentId !== undefined &&
      inverse.document.id !== params.documentId);
  if (wrongScope) {
    throw notFoundError(CHANGE_NOT_FOUND);
  }
  if (inverse.revertedAt !== null) {
    throw new AppError(
      ErrorCode.DocumentAlreadyReverted,
      HttpStatus.CONFLICT,
      ALREADY_REVERTED,
    );
  }
}

async function loadRevertTarget(
  tenant: TenantClient,
  params: RevertChangeParams,
): Promise<RevertTarget> {
  const project = await tenant.project.findFirst({
    where: { key: params.projectKey, deletedAt: null },
    select: { id: true },
  });
  if (!project) {
    throw notFoundError(PROJECT_NOT_FOUND);
  }
  const inverse = await tenant.documentChangeInverse.findUnique({
    where: { changeId: params.changeId },
    select: {
      changeId: true,
      documentId: true,
      inverseOpsJson: true,
      revertedAt: true,
      document: {
        select: {
          id: true,
          type: true,
          projectId: true,
          devDocId: true,
          deletedAt: true,
          devDoc: { select: { kind: true } },
          content: { select: { state: true } },
        },
      },
    },
  });
  assertInverseExists(inverse, project.id, params);
  const devKind = inverse.document.devDoc?.kind;
  return {
    projectId: project.id,
    changeId: inverse.changeId,
    documentId: inverse.documentId,
    docType: StoredDocumentType.parse(inverse.document.type),
    fixedKind: devKind && isFixedDevDocKind(devKind) ? devKind : undefined,
    dbState: inverse.document.content?.state ?? null,
    ops: DocumentInversePayload.parse(inverse.inverseOpsJson).ops,
  };
}

/** 바로 반영된 에이전트 변경의 역연산 복구 서비스(기획·개발 문서 공용, W14-04) */
@Injectable()
export class DocumentRevertService {
  private readonly db: Database;
  private readonly access: WorkspaceAccess;
  private readonly live: LiveDocuments;
  private readonly mutex: DocWriteMutex;

  constructor(
    @Inject(Database) db: Database,
    @Inject(WorkspaceAccess) access: WorkspaceAccess,
    @Inject(LiveDocuments) live: LiveDocuments,
    @Inject(DocWriteMutex) mutex: DocWriteMutex,
  ) {
    this.db = db;
    this.access = access;
    this.live = live;
    this.mutex = mutex;
  }

  async listRevertibleChanges(
    userId: string,
    params: PlanningDocumentParam,
  ): Promise<RevertiblePlanningChangeList> {
    const actor = await this.access.actorFor(params.ws, userId);
    const tenant = this.db.tenant(actor.workspaceId);
    const project = await tenant.project.findFirst({
      where: { key: params.projectKey, deletedAt: null },
      select: { id: true },
    });
    if (!project) {
      throw notFoundError(PROJECT_NOT_FOUND);
    }
    const rows = await tenant.documentChangeInverse.findMany({
      where: {
        documentId: params.documentId,
        document: { projectId: project.id, deletedAt: null },
      },
      orderBy: [{ createdAt: 'desc' }],
      take: REVERTIBLE_LIMIT,
      select: {
        changeId: true,
        inverseOpsJson: true,
        revertedAt: true,
        createdAt: true,
        change: {
          select: {
            actors: {
              select: {
                user: { select: { id: true, name: true } },
                viaGrant: {
                  select: { grantType: true, name: true, clientName: true },
                },
              },
            },
          },
        },
      },
    });
    return { items: rows.map(mapRevertibleRow) };
  }

  async revertChange(
    userId: string,
    params: RevertChangeParams,
    options: RevertChangeOptions = {},
  ): Promise<RevertDocumentChangeResult> {
    const actor = await this.access.authorize(
      params.ws,
      userId,
      'document.edit',
    );
    const target = await loadRevertTarget(
      this.db.tenant(actor.workspaceId),
      params,
    );
    return this.mutex.run(target.documentId, () =>
      this.applyRevert(actor, target, options.viaGrantId ?? null),
    );
  }

  private async applyRevert(
    actor: { workspaceId: string; userId: string },
    target: RevertTarget,
    viaGrantId: string | null,
  ): Promise<RevertDocumentChangeResult> {
    const schemaKind = target.fixedKind ?? target.docType;
    this.validateClone(target, schemaKind);
    const revertedAt = new Date();
    let newChangeId: string | null = null;
    let rev = '';
    const stored = await this.live.replace({
      target: {
        workspaceId: actor.workspaceId,
        projectId: target.projectId,
        documentId: target.documentId,
        documentType: target.docType,
        fixedKind: target.fixedKind,
      },
      userId: actor.userId,
      keepUndo: true,
      write: (doc) => {
        applyInverseOps(doc, target.ops);
        const check = checkDocument(doc, schemaKind);
        if (check.ok) rev = documentHash(check.content);
      },
      meta: {
        actor: { userId: actor.userId, viaGrantId },
        onChangeCreated: (id) => {
          newChangeId = id;
        },
      },
      record: (tx) =>
        this.markReverted(tx, target.changeId, actor.userId, revertedAt),
    });
    if (!stored.ok) {
      throw new AppError(
        ErrorCode.DocumentRevertConflict,
        HttpStatus.CONFLICT,
        REVERT_CONFLICT,
      );
    }
    return {
      changeId: target.changeId,
      documentId: target.documentId,
      revertedAt: revertedAt.toISOString(),
      newChangeId,
      rev,
    };
  }

  private async markReverted(
    tx: Parameters<
      NonNullable<Parameters<LiveDocuments['replace']>[0]['record']>
    >[0],
    changeId: string,
    userId: string,
    revertedAt: Date,
  ): Promise<void> {
    const { count } = await tx.documentChangeInverse.updateMany({
      where: { changeId, revertedAt: null },
      data: { revertedBy: userId, revertedAt },
    });
    if (count === 0) {
      throw new AppError(
        ErrorCode.DocumentAlreadyReverted,
        HttpStatus.CONFLICT,
        ALREADY_REVERTED,
      );
    }
  }

  private validateClone(
    target: RevertTarget,
    schemaKind: FixedDevDocKind | StoredDocumentType,
  ): void {
    const clone = new Y.Doc({ gc: true });
    try {
      const openDoc = this.live.open(target.documentId);
      const state = openDoc ? Y.encodeStateAsUpdate(openDoc) : target.dbState;
      if (state) {
        Y.applyUpdate(clone, state);
      }
      ensureSchemaVersion(clone);
      applyInverseOps(clone, target.ops);
      const check = checkDocument(clone, schemaKind);
      if (!check.ok) {
        throw new AppError(
          ErrorCode.DocumentRevertConflict,
          HttpStatus.CONFLICT,
          REVERT_CONFLICT,
          {
            errors: check.paths.map((path) => ({
              path,
              message: REVERT_CONFLICT,
            })),
          },
        );
      }
    } finally {
      clone.destroy();
    }
  }
}
