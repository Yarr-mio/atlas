import { Inject, Injectable } from '@nestjs/common';
import { can } from '@polaris/policy';
import { QA_TC_COLLAB_PREFIX } from '@polaris/schema';
import { z } from 'zod';
import { notFoundError } from '@/common/errors/app-error.ts';
import { readCookie } from '@/common/http/cookies.ts';
import { Database } from '@/infra/prisma/index.ts';
import { AuthCookie } from '@/modules/auth/auth-cookies.ts';
import { SessionService } from '@/modules/auth/session.service.ts';
import { QaTcStoreService } from '@/modules/qa-case/qa-tc-store.service.ts';
import { QaTcRejectedChanges } from '@/modules/qa-case/qa-tc-rejected.ts';

const Id = z.uuid();
const notFound = (): Error => notFoundError('TC 통합 문서를 찾을 수 없습니다.');

export const QA_TC_CONTEXT_KIND = 'qa-tc';

export interface QaTcCollabContext {
  kind: typeof QA_TC_CONTEXT_KIND;
  actorKind?: 'user' | 'agent';
  workspaceId: string;
  projectId: string;
  qaCaseId: string;
  userId: string;
  sessionId: string;
  userName: string;
  readOnly: boolean;
  presenceColor?: string;
}

export function qaTcCaseIdOf(documentName: string): string | null {
  if (!documentName.startsWith(QA_TC_COLLAB_PREFIX)) {
    return null;
  }
  const parsed = Id.safeParse(documentName.slice(QA_TC_COLLAB_PREFIX.length));
  return parsed.success ? parsed.data : null;
}

export function isQaTcContext(context: unknown): context is QaTcCollabContext {
  return (
    typeof context === 'object' &&
    context !== null &&
    (context as { kind?: unknown }).kind === QA_TC_CONTEXT_KIND
  );
}

/** TC 협업 연결 인증, 세션과 팀 멤버십과 QA 건의 TC 문서 확인 */
@Injectable()
export class QaTcCollabAccess {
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
    qaCaseId: string,
  ): Promise<QaTcCollabContext> {
    const session = await this.sessions.require(
      readCookie(cookieHeader ?? undefined, AuthCookie.Session),
    );
    const workspaceId = await this.db.qaCaseWorkspace(qaCaseId);
    if (workspaceId === null) {
      throw notFound();
    }
    const tenant = this.db.tenant(workspaceId);
    const [member, qaCase, workbook] = await Promise.all([
      tenant.workspaceMember.findFirst({
        where: { userId: session.userId },
        include: { user: { select: { name: true } } },
      }),
      tenant.qaCase.findFirst({
        where: { id: qaCaseId, project: { deletedAt: null } },
        select: { projectId: true },
      }),
      tenant.qaTcWorkbook.findFirst({
        where: { qaCaseId },
        select: { id: true },
      }),
    ]);
    if (!member || !qaCase || !workbook) {
      throw notFound();
    }
    return {
      kind: QA_TC_CONTEXT_KIND,
      workspaceId,
      projectId: qaCase.projectId,
      qaCaseId,
      userId: session.userId,
      sessionId: session.sessionId,
      userName: member.user.name,
      readOnly: !can({ workspaceId, role: member.role }, 'qa.edit', {
        workspaceId,
      }),
    };
  }
}

/** 협업 서버에 넘기는 TC 접근 서비스 */
@Injectable()
export class QaTcCollabServices {
  readonly access: QaTcCollabAccess;
  readonly store: QaTcStoreService;
  readonly rejected: QaTcRejectedChanges;

  constructor(
    @Inject(QaTcCollabAccess) access: QaTcCollabAccess,
    @Inject(QaTcStoreService) store: QaTcStoreService,
    @Inject(QaTcRejectedChanges) rejected: QaTcRejectedChanges,
  ) {
    this.access = access;
    this.store = store;
    this.rejected = rejected;
  }
}
