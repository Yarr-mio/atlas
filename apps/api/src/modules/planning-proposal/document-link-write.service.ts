import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { linkItems, selectLinks } from '@polaris/doc-model';
import {
  ErrorCode,
  type ProjectParam,
  StoredDocumentType,
} from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import type { StoreMeta } from '@/modules/document/document-store-steps.ts';
import {
  PlanningLive,
  PlanningScope,
} from '@/modules/planning-proposal/planning-runtime.ts';

const DOC_NOT_FOUND = '연결할 문서를 찾을 수 없습니다.';
const VALIDATION_ERROR = '링크를 추가할 수 없습니다.';

export interface LinkItemsWriteInput {
  sourceDocumentId: string;
  sourceItemId: string;
  targetDocumentId: string;
  targetItemId: string;
}

/** 에이전트 추적 링크 연결 서비스(link_items MCP 도구용, W14-05) */
@Injectable()
export class DocumentLinkWriteService {
  private readonly scope: PlanningScope;
  private readonly runtime: PlanningLive;

  constructor(
    @Inject(PlanningScope) scope: PlanningScope,
    @Inject(PlanningLive) runtime: PlanningLive,
  ) {
    this.scope = scope;
    this.runtime = runtime;
  }

  async link(
    userId: string,
    params: ProjectParam,
    input: LinkItemsWriteInput,
    viaGrantId: string,
  ): Promise<{
    created: boolean;
    linkId: string | null;
    changeId: string | null;
  }> {
    const actor = await this.scope.access.authorize(
      params.ws,
      userId,
      'document.edit',
    );
    const project = await this.scope.projects.find(actor, params.projectKey);
    const tenant = this.scope.db.tenant(actor.workspaceId);
    const [sourceDoc, targetDoc] = await Promise.all([
      tenant.document.findFirst({
        where: {
          id: input.sourceDocumentId,
          projectId: project.id,
          deletedAt: null,
        },
        select: { id: true, type: true },
      }),
      tenant.document.findFirst({
        where: {
          id: input.targetDocumentId,
          projectId: project.id,
          deletedAt: null,
        },
        select: { id: true },
      }),
    ]);
    if (!sourceDoc || !targetDoc) throw notFoundError(DOC_NOT_FOUND);
    const targetAnchor = await tenant.anchor.findFirst({
      where: {
        documentId: targetDoc.id,
        itemKey: input.targetItemId,
        deleted: false,
      },
      select: { contentHash: true },
    });
    return this.runtime.mutex.run(sourceDoc.id, () =>
      this.commitLink(
        {
          workspaceId: actor.workspaceId,
          projectId: project.id,
          userId: actor.userId,
          viaGrantId,
          sourceDoc,
        },
        input,
        targetAnchor?.contentHash ?? null,
      ),
    );
  }

  private async commitLink(
    ctx: {
      workspaceId: string;
      projectId: string;
      userId: string;
      viaGrantId: string;
      sourceDoc: { id: string; type: string };
    },
    input: LinkItemsWriteInput,
    acknowledgedHash: string | null,
  ) {
    let created = false;
    let linkId: string | null = null;
    let changeId: string | null = null;
    const meta: StoreMeta = {
      actor: { userId: ctx.userId, viaGrantId: ctx.viaGrantId },
      onChangeCreated: (id) => {
        changeId = id;
      },
    };
    const stored = await this.runtime.live.replace({
      target: {
        workspaceId: ctx.workspaceId,
        projectId: ctx.projectId,
        documentId: ctx.sourceDoc.id,
        documentType: StoredDocumentType.parse(ctx.sourceDoc.type),
      },
      userId: ctx.userId,
      keepUndo: true,
      write: (doc) => {
        const res = writeLinkInDoc(doc, input, acknowledgedHash, meta);
        created = res.created;
        linkId = res.linkId;
      },
      meta,
    });
    if (!stored.ok) {
      throw new AppError(
        ErrorCode.DocumentValidationFailed,
        HttpStatus.BAD_REQUEST,
        VALIDATION_ERROR,
      );
    }
    return { created, linkId, changeId };
  }
}

function writeLinkInDoc(
  doc: Parameters<typeof linkItems>[0],
  input: LinkItemsWriteInput,
  acknowledgedHash: string | null,
  meta: StoreMeta,
): { created: boolean; linkId: string | null } {
  const created = linkItems(doc, {
    source: input.sourceItemId,
    targetDocument: input.targetDocumentId,
    targetItem: input.targetItemId,
    ...(acknowledgedHash ? { acknowledgedHash } : {}),
  });
  if (!created) return { created: false, linkId: null };
  const match = selectLinks(doc).find(
    (l) =>
      l.source === input.sourceItemId &&
      l.targetDocument === input.targetDocumentId &&
      l.targetItem === input.targetItemId,
  );
  if (match) {
    meta.inverseOps = {
      version: 1,
      ops: [{ kind: 'ydoc_link_delete', linkId: match.id }],
    };
  }
  return { created: true, linkId: match?.id ?? null };
}
