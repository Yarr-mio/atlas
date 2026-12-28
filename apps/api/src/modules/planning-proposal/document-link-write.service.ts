import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  DocShare,
  linkItems,
  prdSectionBody,
  selectLinks,
} from '@polaris/doc-model';
import { ErrorCode, PlanningKind, type ProjectParam } from '@polaris/schema';
import type * as Y from 'yjs';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import type { StoreMeta } from '@/modules/document/document-store-steps.ts';
import {
  createsGoDirect,
  readProjectSettings,
} from '@/modules/project/project-settings.ts';
import {
  PlanningLive,
  PlanningScope,
} from '@/modules/planning-proposal/planning-runtime.ts';

const DOC_NOT_FOUND = '연결할 문서를 찾을 수 없습니다.';
const TARGET_NOT_FOUND = '대상 항목을 찾을 수 없습니다.';
const SOURCE_NOT_PLANNING = '출발 문서는 기획 문서여야 합니다.';
const SOURCE_ITEM_NOT_FOUND = '출발 문서에서 항목을 찾을 수 없습니다.';
const VALIDATION_ERROR = '링크를 추가할 수 없습니다.';
const POLICY_DENIED =
  '이 프로젝트는 AI가 기획 문서에 더하는 내용을 제안으로만 받습니다. 추적 링크는 제안으로 만들 수 없으니 사람에게 연결을 요청하세요.';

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
    assertLinkAllowed(project.settings);
    const tenant = this.scope.db.tenant(actor.workspaceId);
    const { sourceKind, acknowledgedHash } = await this.validateTargets(
      tenant,
      project.id,
      input,
    );
    return this.runtime.mutex.run(input.sourceDocumentId, () =>
      this.commitLink(
        {
          workspaceId: actor.workspaceId,
          projectId: project.id,
          userId: actor.userId,
          viaGrantId,
          sourceDocId: input.sourceDocumentId,
          sourceKind,
        },
        input,
        acknowledgedHash,
      ),
    );
  }

  private async validateTargets(
    tenant: ReturnType<PlanningScope['db']['tenant']>,
    projectId: string,
    input: LinkItemsWriteInput,
  ): Promise<{ sourceKind: PlanningKind; acknowledgedHash: string | null }> {
    const [sourceDoc, targetDoc] = await Promise.all([
      tenant.document.findFirst({
        where: { id: input.sourceDocumentId, projectId, deletedAt: null },
        select: { id: true, type: true },
      }),
      tenant.document.findFirst({
        where: { id: input.targetDocumentId, projectId, deletedAt: null },
        select: { id: true },
      }),
    ]);
    if (!sourceDoc || !targetDoc) throw notFoundError(DOC_NOT_FOUND);
    const sourceKind = PlanningKind.safeParse(sourceDoc.type);
    if (!sourceKind.success) {
      throw new AppError(
        ErrorCode.DocumentValidationFailed,
        HttpStatus.BAD_REQUEST,
        SOURCE_NOT_PLANNING,
      );
    }
    const targetAnchor = await tenant.anchor.findFirst({
      where: {
        documentId: targetDoc.id,
        itemKey: input.targetItemId,
        deleted: false,
      },
      select: { contentHash: true },
    });
    if (!targetAnchor) throw notFoundError(TARGET_NOT_FOUND);
    return {
      sourceKind: sourceKind.data,
      acknowledgedHash: targetAnchor.contentHash,
    };
  }

  private async commitLink(
    ctx: {
      workspaceId: string;
      projectId: string;
      userId: string;
      viaGrantId: string;
      sourceDocId: string;
      sourceKind: PlanningKind;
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
        documentId: ctx.sourceDocId,
        documentType: ctx.sourceKind,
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

/** 링크는 기획 문서에 더하는 내용이다. 스코프(write · qa:write)는 도구가 먼저 확인한다 */
function assertLinkAllowed(settings: unknown): void {
  const policy = readProjectSettings(settings).agentPlanningWritePolicy;
  if (!createsGoDirect(policy)) {
    throw new AppError(
      ErrorCode.AgentPolicyDenied,
      HttpStatus.FORBIDDEN,
      POLICY_DENIED,
    );
  }
}

function hasSourceItem(doc: Y.Doc, sourceItemId: string): boolean {
  const item = doc.getMap<Y.Map<unknown>>(DocShare.Items).get(sourceItemId);
  if (item && item.get('deleted') !== true) {
    return true;
  }
  return prdSectionBody(doc, sourceItemId) !== null;
}

function writeLinkInDoc(
  doc: Y.Doc,
  input: LinkItemsWriteInput,
  acknowledgedHash: string | null,
  meta: StoreMeta,
): { created: boolean; linkId: string | null } {
  if (!hasSourceItem(doc, input.sourceItemId)) {
    throw new AppError(
      ErrorCode.DocumentValidationFailed,
      HttpStatus.BAD_REQUEST,
      SOURCE_ITEM_NOT_FOUND,
    );
  }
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
