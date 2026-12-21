import { Inject, Injectable } from '@nestjs/common';
import {
  type CommentDocumentParam,
  DocumentVariant,
  StoredDocumentType,
} from '@polaris/schema';
import { notFoundError } from '@/common/errors/app-error.ts';
import { Database, type TenantClient } from '@/infra/prisma/index.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import {
  WorkspaceAccess,
  type WorkspaceActor,
} from '@/modules/workspace/workspace-access.service.ts';

const DOCUMENT_NOT_FOUND = '문서를 찾을 수 없습니다.';
/** 개발 문서는 Markdown 본문(사람용 · AI용)에만 댓글을 단다. 고정 문서의 구조화 본문은 W11-2 */
const COMMENTABLE_VARIANTS = [
  DocumentVariant.enum.human,
  DocumentVariant.enum.agent,
];

export interface CommentContext {
  actor: WorkspaceActor;
  tenant: TenantClient;
  projectId: string;
  documentId: string;
}

/**
 * 요청 경로의 팀 · 프로젝트 · 문서를 확정한다. 팀원이면 누구나 댓글을 단다. 팀원이 아니거나 다른 프로젝트 · 지운 문서면 같은 404.
 * 기획 문서와 개발 문서 Markdown 본문(dev_doc 사람용 · AI용, W11-07)에 댓글을 단다. 고정 문서의 구조화 본문은 같은 404
 */
@Injectable()
export class CommentScope {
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

  async resolve(
    userId: string,
    { ws, projectKey, documentId }: CommentDocumentParam,
  ): Promise<CommentContext> {
    const actor = await this.access.actorFor(ws, userId);
    const project = await this.projects.find(actor, projectKey);
    const tenant = this.db.tenant(actor.workspaceId);
    const document = await tenant.document.findFirst({
      where: {
        id: documentId,
        projectId: project.id,
        deletedAt: null,
        type: { in: StoredDocumentType.options },
        OR: [{ variant: null }, { variant: { in: COMMENTABLE_VARIANTS } }],
      },
      select: { id: true },
    });
    if (!document) {
      throw notFoundError(DOCUMENT_NOT_FOUND);
    }
    return { actor, tenant, projectId: project.id, documentId: document.id };
  }
}
