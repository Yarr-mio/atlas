import { Inject, Injectable } from '@nestjs/common';
import {
  defaultQaTcContent,
  encodeQaTcDoc,
  projectQaTc,
  qaTcDocFromContent,
} from '@polaris/doc-model';
import {
  qaTcCollabName,
  type QaTcWorkbook,
  type QaTcWorkbookParam,
  SseOp,
} from '@polaris/schema';
import { notFoundError } from '@/common/errors/app-error.ts';
import { isUniqueViolation } from '@/infra/prisma/index.ts';
import {
  saveAgentDraft,
  type AgentSaveServices,
} from '@/modules/qa-case/qa-tc-agent-save.ts';
import {
  jsonValue,
  QaTcAccess,
  WORKBOOK_NOT_FOUND,
} from '@/modules/qa-case/qa-tc-access.ts';
import { QaTcLiveDocuments } from '@/modules/qa-case/qa-tc-live.ts';
import { storedQaTcDoc } from '@/modules/qa-case/qa-tc-state.ts';
import { QaTcStoreService } from '@/modules/qa-case/qa-tc-store.service.ts';

/** QA TC 통합 문서 조회/생성과 에이전트 작업 */
@Injectable()
export class QaTcService {
  private readonly access: QaTcAccess;

  constructor(
    @Inject(QaTcAccess) access: QaTcAccess,
    @Inject(QaTcLiveDocuments) live: QaTcLiveDocuments,
    @Inject(QaTcStoreService) store: QaTcStoreService,
  ) {
    this.access = access;
    this.live = live;
    this.store = store;
  }

  private readonly live: QaTcLiveDocuments;
  private readonly store: QaTcStoreService;

  async get(userId: string, params: QaTcWorkbookParam): Promise<QaTcWorkbook> {
    const { actor } = await this.access.scope(userId, params, false);
    const workbook = await this.access.tenant(actor).qaTcWorkbook.findFirst({
      where: { qaCaseId: params.qaCaseId },
      include: {
        editor: { select: { id: true, name: true } },
        creator: { select: { id: true, name: true } },
      },
    });
    if (!workbook) {
      throw notFoundError(WORKBOOK_NOT_FOUND);
    }
    return {
      qaCaseId: workbook.qaCaseId,
      version: workbook.version,
      content: projectQaTc(storedQaTcDoc(workbook)),
      collabName: qaTcCollabName(workbook.qaCaseId),
      createdBy: workbook.creator
        ? { userId: workbook.creator.id, name: workbook.creator.name }
        : null,
      createdAt: workbook.createdAt.toISOString(),
      updatedBy: { userId: workbook.editor.id, name: workbook.editor.name },
      updatedAt: workbook.updatedAt.toISOString(),
      updatedActorKind: workbook.updatedActorKind,
      updatedViaGrantId: workbook.updatedViaGrantId,
    };
  }

  async create(
    userId: string,
    params: QaTcWorkbookParam,
  ): Promise<QaTcWorkbook> {
    const scope = await this.access.scope(userId, params, true);
    const content = defaultQaTcContent();
    const doc = qaTcDocFromContent(content);
    let created = false;
    try {
      await this.access.tenant(scope.actor).qaTcWorkbook.create({
        data: {
          workspaceId: scope.actor.workspaceId,
          qaCaseId: params.qaCaseId,
          version: 1,
          content: jsonValue(content),
          state: new Uint8Array(encodeQaTcDoc(doc)),
          createdBy: userId,
          updatedBy: userId,
        },
      });
      created = true;
    } catch (error) {
      if (!isUniqueViolation(error)) {
        throw error;
      }
    }
    if (created) {
      this.access.publish(scope, params.qaCaseId, SseOp.enum.created);
    }
    return this.get(userId, params);
  }

  async saveAgentDraft(
    userId: string,
    params: QaTcWorkbookParam,
    input: unknown,
    viaGrantId: string | null = null,
  ): Promise<{ version: number }> {
    const services: AgentSaveServices = {
      access: this.access,
      live: this.live,
      store: this.store,
    };
    const result = await saveAgentDraft(
      services,
      { userId, params, input },
      { viaGrantId },
    );
    if (result.changed) {
      result.publish();
    }
    return { version: result.version };
  }
}
