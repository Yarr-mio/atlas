import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  checkDocument,
  deleteItem,
  DocShare,
  ensureSchemaVersion,
  markdownTextOf,
  selectMarkdown,
} from '@polaris/doc-model';
import {
  type DocumentInverseOp,
  DocumentInversePayload,
  ErrorCode,
  type FixedDevDocKind,
  isFixedDevDocKind,
  type RevertDocumentChangeResult,
  StoredDocumentType,
} from '@polaris/schema';
import * as Y from 'yjs';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import { Database, type TenantClient } from '@/infra/prisma/index.ts';
import { applyMarkdownInverse } from '@/modules/dev-doc/markdown-edit.ts';
import { DocWriteMutex } from '@/modules/document/doc-write-mutex.ts';
import { documentHash } from '@/modules/document/document-hash.ts';
import { LiveDocuments } from '@/modules/document/live-documents.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

const InverseOpKind = {
  MarkdownReplace: 'markdown_replace',
  YdocItemDelete: 'ydoc_item_delete',
} as const;

const PROJECT_NOT_FOUND = '프로젝트를 찾을 수 없습니다.';
const CHANGE_NOT_FOUND = '되돌릴 수 있는 변경 이력을 찾을 수 없습니다.';
const ALREADY_REVERTED = '이미 되돌린 변경입니다.';
const REVERT_CONFLICT = '현재 문서 상태와 충돌해 되돌릴 수 없습니다.';

export interface RevertChangeParams {
  ws: string;
  projectKey: string;
  changeId: string;
  devDocId?: string;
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

function replaceMarkdownText(doc: Y.Doc, nextMarkdown: string): void {
  const text = markdownTextOf(doc);
  if (text.length > 0) {
    text.delete(0, text.length);
  }
  if (nextMarkdown.length > 0) {
    text.insert(0, nextMarkdown);
  }
}

function restoreYdocItem(
  doc: Y.Doc,
  itemId: string,
  previousFields: Record<string, unknown>,
): void {
  const items = doc.getMap<Y.Map<unknown>>(DocShare.Items);
  let item = items.get(itemId);
  if (!item) {
    item = new Y.Map<unknown>();
    items.set(itemId, item);
  }
  for (const key of [...item.keys()]) {
    if (!(key in previousFields)) {
      item.delete(key);
    }
  }
  for (const [key, value] of Object.entries(previousFields)) {
    item.set(key, value);
  }
}

function applyInverseOps(doc: Y.Doc, ops: readonly DocumentInverseOp[]): void {
  for (let i = ops.length - 1; i >= 0; i -= 1) {
    const op = ops[i]!;
    if (op.kind === InverseOpKind.MarkdownReplace) {
      replaceMarkdownText(doc, applyMarkdownInverse(selectMarkdown(doc), op));
    } else if (op.kind === InverseOpKind.YdocItemDelete) {
      deleteItem(doc, op.itemId);
    } else {
      restoreYdocItem(doc, op.itemId, op.previousFields);
    }
  }
}

function assertInverseExists(
  inverse: {
    revertedAt: Date | null;
    document: {
      projectId: string;
      devDocId: string | null;
      deletedAt: Date | null;
    };
  } | null,
  projectId: string,
  devDocId: string | undefined,
): asserts inverse is NonNullable<typeof inverse> {
  const wrongScope =
    !inverse ||
    inverse.document.projectId !== projectId ||
    inverse.document.deletedAt !== null ||
    (devDocId !== undefined && inverse.document.devDocId !== devDocId);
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
  assertInverseExists(inverse, project.id, params.devDocId);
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
