import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { can } from '@polaris/policy';
import { ErrorCode } from '@polaris/schema';
import { z } from 'zod';
import { AppError } from '@/common/errors/app-error.ts';
import { readCookie } from '@/common/http/cookies.ts';
import { Database } from '@/infra/prisma/index.ts';
import { AuthCookie } from '@/modules/auth/auth-cookies.ts';
import { SessionService } from '@/modules/auth/session.service.ts';
import type { CollabContext } from '@/modules/document/collab-context.ts';

const DocumentId = z.uuid();

function notFound(): AppError {
  return new AppError(
    ErrorCode.RequestNotFound,
    HttpStatus.NOT_FOUND,
    '문서를 찾을 수 없습니다.',
  );
}

/** 문서 연결 인증: 세션 쿠키 → 사용자, 팀원이 아니거나 없는 문서는 같은 404(I05), can()으로 편집 여부(S-6 ①) */
@Injectable()
export class DocumentAccessService {
  private readonly db: Database;
  private readonly sessions: SessionService;

  constructor(
    @Inject(Database) db: Database,
    @Inject(SessionService) sessions: SessionService,
  ) {
    this.db = db;
    this.sessions = sessions;
  }

  async connect(
    cookieHeader: string | null,
    documentName: string,
  ): Promise<CollabContext> {
    // 리뷰(2026-12-17): 쿠키 → 세션 · 401을 SessionService.require로 옮겼다(세션 가드와 같은 본문)
    const session = await this.sessions.require(
      readCookie(cookieHeader ?? undefined, AuthCookie.Session),
    );
    const documentId = DocumentId.safeParse(documentName);
    if (!documentId.success) {
      throw notFound();
    }
    return this.contextFor(session.userId, documentId.data);
  }

  private async contextFor(
    userId: string,
    documentId: string,
  ): Promise<CollabContext> {
    const workspaceId = await this.db.documentWorkspace(documentId);
    if (workspaceId === null) {
      throw notFound();
    }
    const tenant = this.db.tenant(workspaceId);
    const [member, document] = await Promise.all([
      tenant.workspaceMember.findFirst({
        where: { userId },
        include: { user: { select: { name: true } } },
      }),
      tenant.document.findFirst({
        where: {
          id: documentId,
          deletedAt: null,
          project: { deletedAt: null },
        },
      }),
    ]);
    if (!member || !document) {
      throw notFound();
    }
    const actor = { workspaceId, role: member.role };
    return {
      userId,
      userName: member.user.name,
      workspaceId,
      projectId: document.projectId,
      documentId,
      documentType: document.type,
      readOnly: !can(actor, 'document.edit', { workspaceId }),
    };
  }
}
