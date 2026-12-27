import { Inject, Injectable, Logger } from '@nestjs/common';
import { checkQaIncident } from '@polaris/doc-model';
import { can } from '@polaris/policy';
import {
  QA_INCIDENT_COLLAB_PREFIX,
  type QaIncidentType,
  SseOp,
} from '@polaris/schema';
import { setTimeout as sleep } from 'node:timers/promises';
import * as Y from 'yjs';
import { z } from 'zod';
import { notFoundError } from '@/common/errors/app-error.ts';
import { readCookie } from '@/common/http/cookies.ts';
import { Database } from '@/infra/prisma/index.ts';
import { qaIncidentChanged, RealtimeBus } from '@/infra/realtime/index.ts';
import { AuthCookie } from '@/modules/auth/auth-cookies.ts';
import { SessionService } from '@/modules/auth/session.service.ts';
import type { StoreResult } from '@/modules/document/document-store.service.ts';

const STORE_ATTEMPTS = 3;
const RETRY_DELAY_MS = 200;
const SERVER_ORIGIN = 'server';
const Id = z.uuid();

const notFound = (): Error => notFoundError('장애 리포트를 찾을 수 없습니다.');

/** 저장 대상, 연결 인증에서 정함 */
export interface QaIncidentStoreTarget {
  workspaceId: string;
  projectId: string;
  incidentId: string;
  incidentType: QaIncidentType;
}

export interface QaIncidentCollabContext extends QaIncidentStoreTarget {
  userId: string;
  sessionId: string;
  userName: string;
  readOnly: boolean;
}

export function isQaIncidentCollab(documentName: string): boolean {
  return documentName.startsWith(QA_INCIDENT_COLLAB_PREFIX);
}

/** 장애 리포트 협업 문서의 연결 인증, 불러오기, 저장 */
@Injectable()
export class QaIncidentCollabService {
  private readonly logger = new Logger(QaIncidentCollabService.name);
  private readonly db: Database;
  private readonly sessions: SessionService;
  private readonly events: RealtimeBus;

  constructor(
    @Inject(Database) db: Database,
    @Inject(SessionService) sessions: SessionService,
    @Inject(RealtimeBus) events: RealtimeBus,
  ) {
    this.db = db;
    this.sessions = sessions;
    this.events = events;
  }

  /** 팀원이 아니거나 없는 문서는 같은 404, 편집 여부는 qa.edit로 판정 */
  async connect(
    cookieHeader: string | null,
    documentName: string,
  ): Promise<QaIncidentCollabContext> {
    const session = await this.sessions.require(
      readCookie(cookieHeader ?? undefined, AuthCookie.Session),
    );
    const id = Id.safeParse(
      documentName.slice(QA_INCIDENT_COLLAB_PREFIX.length),
    );
    const workspaceId = id.success
      ? await this.db.qaIncidentWorkspace(id.data)
      : null;
    if (!id.success || workspaceId === null) {
      throw notFound();
    }
    const tenant = this.db.tenant(workspaceId);
    const [member, incident] = await Promise.all([
      tenant.workspaceMember.findFirst({
        where: { userId: session.userId },
        include: { user: { select: { name: true } } },
      }),
      tenant.qaIncidentReport.findFirst({
        where: { id: id.data, project: { deletedAt: null } },
        select: { projectId: true, type: true },
      }),
    ]);
    if (!member || !incident) {
      throw notFound();
    }
    return {
      workspaceId,
      projectId: incident.projectId,
      incidentId: id.data,
      incidentType: incident.type,
      userId: session.userId,
      sessionId: session.sessionId,
      userName: member.user.name,
      readOnly: !can({ workspaceId, role: member.role }, 'qa.edit', {
        workspaceId,
      }),
    };
  }

  async loadInto(target: QaIncidentStoreTarget, doc: Y.Doc): Promise<void> {
    const row = await this.db
      .tenant(target.workspaceId)
      .qaIncidentReport.findFirst({
        where: { id: target.incidentId },
        select: { state: true },
      });
    if (!row) {
      throw notFound();
    }
    Y.applyUpdate(doc, new Uint8Array(row.state), SERVER_ORIGIN);
  }

  /** 검증을 통과한 내용만 저장하고 다른 화면에 알림 */
  async store(target: QaIncidentStoreTarget, doc: Y.Doc): Promise<StoreResult> {
    const check = checkQaIncident(doc, target.incidentType);
    if (!check.ok) {
      return check;
    }
    await this.write(target, new Uint8Array(Y.encodeStateAsUpdate(doc)));
    this.events.publish(
      target.workspaceId,
      qaIncidentChanged(
        target.projectId,
        target.incidentId,
        SseOp.enum.updated,
      ),
    );
    return { ok: true };
  }

  private async write(
    target: QaIncidentStoreTarget,
    state: Uint8Array<ArrayBuffer>,
  ): Promise<void> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        await this.db.tenant(target.workspaceId).qaIncidentReport.updateMany({
          where: { id: target.incidentId },
          data: { state },
        });
        return;
      } catch (error) {
        if (attempt >= STORE_ATTEMPTS) {
          throw error;
        }
        this.logger.warn(
          `장애 리포트 ${target.incidentId} 저장 실패, 다시 시도`,
        );
        await sleep(RETRY_DELAY_MS * attempt);
      }
    }
  }
}
