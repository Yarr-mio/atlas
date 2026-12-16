import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  AuditAction,
  ErrorCode,
  type InviteRole,
  type Member,
  SseEntity,
  SseOp,
} from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import {
  Database,
  type TenantClient,
  WorkspaceRole,
} from '@/infra/prisma/index.ts';
import {
  auditLogAdded,
  type Change,
  RealtimeBus,
  RevocationBus,
  RevocationKind,
} from '@/infra/realtime/index.ts';
import { AuditTarget, recordAudit } from '@/modules/workspace/audit.service.ts';
import {
  WorkspaceAccess,
  type WorkspaceActor,
} from '@/modules/workspace/workspace-access.service.ts';

type MemberClient = Pick<TenantClient, 'workspaceMember'>;

/** 멤버 목록 · 팀 역할 변경 · 내보내기 (F04, B-7) */
@Injectable()
export class MembersService {
  private readonly db: Database;
  private readonly access: WorkspaceAccess;
  private readonly events: RealtimeBus;
  private readonly revocations: RevocationBus;

  constructor(
    @Inject(Database) db: Database,
    @Inject(WorkspaceAccess) access: WorkspaceAccess,
    @Inject(RealtimeBus) events: RealtimeBus,
    @Inject(RevocationBus) revocations: RevocationBus,
  ) {
    this.db = db;
    this.access = access;
    this.events = events;
    this.revocations = revocations;
  }

  async list(userId: string, ws: string): Promise<Member[]> {
    const actor = await this.access.actorFor(ws, userId);
    const rows = await this.db
      .tenant(actor.workspaceId)
      .workspaceMember.findMany({
        orderBy: { createdAt: 'asc' },
        include: { user: true },
      });
    return rows.map((row) => ({
      userId: row.userId,
      name: row.user.name,
      email: row.user.email,
      avatarUrl: row.user.avatarUrl,
      role: row.role,
    }));
  }

  async changeRole(
    actorUserId: string,
    ws: string,
    userId: string,
    role: InviteRole,
  ): Promise<void> {
    const actor = await this.access.authorize(ws, actorUserId, 'member.role');
    const changed = await this.db
      .tenant(actor.workspaceId)
      .$transaction(async (tx) => {
        const target = await this.editableMember(tx, userId);
        if (target.role === role) {
          return false;
        }
        await tx.workspaceMember.updateMany({
          where: { userId },
          data: { role },
        });
        await recordAudit(tx, {
          workspaceId: actor.workspaceId,
          actorUserId: actor.userId,
          action: AuditAction.MemberRoleChange,
          targetType: AuditTarget.Member,
          targetId: userId,
          targetLabel: `${target.user.name}: ${target.role} → ${role}`,
          metadata: { from: target.role, to: role },
        });
        return true;
      });
    if (changed) {
      this.publish(actor, userId, SseOp.enum.updated);
    }
  }

  async remove(actorUserId: string, ws: string, userId: string): Promise<void> {
    const actor = await this.access.authorize(ws, actorUserId, 'member.role');
    await this.db.tenant(actor.workspaceId).$transaction(async (tx) => {
      const target = await this.editableMember(tx, userId);
      await tx.workspaceMember.deleteMany({ where: { userId } });
      await recordAudit(tx, {
        workspaceId: actor.workspaceId,
        actorUserId: actor.userId,
        action: AuditAction.MemberRemove,
        targetType: AuditTarget.Member,
        targetId: userId,
        targetLabel: target.user.name,
      });
    });
    this.publish(actor, userId, SseOp.enum.deleted);
  }

  /** 멤버 id는 사용자 id다. 알린 뒤 그 사람의 이 팀 협업 · SSE 연결을 닫는다(다시 연결하면 새 권한으로 판정) */
  private publish(actor: WorkspaceActor, userId: string, op: SseOp): void {
    const membership: Change = {
      entity: SseEntity.enum.membership,
      op,
      id: userId,
    };
    this.events.publish(
      actor.workspaceId,
      membership,
      auditLogAdded(actor.workspaceId),
    );
    this.revocations.revoke({
      kind: RevocationKind.Membership,
      workspaceId: actor.workspaceId,
      userId,
    });
  }

  /** owner는 소유권 이전(workspace.transfer)으로만 바뀐다. 그래서 owner 1명 이상이 유지된다 */
  private async editableMember(client: MemberClient, userId: string) {
    const target = await client.workspaceMember.findFirst({
      where: { userId },
      include: { user: { select: { name: true } } },
    });
    if (!target) {
      throw notFoundError('팀 멤버를 찾을 수 없습니다.');
    }
    if (target.role === WorkspaceRole.owner) {
      throw new AppError(
        ErrorCode.MemberOwnerLocked,
        HttpStatus.CONFLICT,
        'owner의 역할은 바꾸거나 내보낼 수 없습니다.',
      );
    }
    return target;
  }
}
