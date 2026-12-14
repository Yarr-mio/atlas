import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { can } from '@polaris/policy';
import {
  AuditAction,
  ErrorCode,
  type MoveToTrashInput,
  SseEntity,
  SseOp,
  TRASH_RETENTION_DAYS,
  type TrashItem,
  TrashKind,
  type TrashList,
} from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import {
  Database,
  type TrashItem as TrashItemRow,
} from '@/infra/prisma/index.ts';
import { auditLogAdded, RealtimeBus } from '@/infra/realtime/index.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import type {
  TrashClient,
  TrashTarget,
} from '@/modules/trash/trash-target.ts';
import { TrashTargets } from '@/modules/trash/trash-targets.service.ts';
import { AuditService } from '@/modules/workspace/audit.service.ts';
import {
  WorkspaceAccess,
  type WorkspaceActor,
} from '@/modules/workspace/workspace-access.service.ts';

const DAY_MS = 86_400_000;
const RETENTION_MS = TRASH_RETENTION_DAYS * DAY_MS;

type ItemWithDeleter = TrashItemRow & { deleter: { name: string } | null };

const WITH_DELETER = { deleter: { select: { name: true } } } as const;

function toItem(row: ItemWithDeleter): TrashItem {
  return {
    id: row.id,
    kind: TrashKind.parse(row.kind),
    targetId: row.targetId,
    label: row.label,
    deletedByName: row.deleter?.name ?? null,
    deletedAt: row.deletedAt.toISOString(),
    purgeAt: new Date(row.deletedAt.getTime() + RETENTION_MS).toISOString(),
  };
}

function notFound(detail: string): AppError {
  return new AppError(ErrorCode.RequestNotFound, HttpStatus.NOT_FOUND, detail);
}

/** 30일 정리의 기준 시각: 이보다 먼저 들어간 항목을 지운다 */
export function retentionCutoff(now: Date): Date {
  return new Date(now.getTime() - RETENTION_MS);
}

/** 휴지통 목록(F10) · 옮기기 · 복원 · 영구 삭제(H05) · 30일 정리 (저장 S-12, 감사 B-7) */
@Injectable()
export class TrashService {
  private readonly db: Database;
  private readonly access: WorkspaceAccess;
  private readonly projects: ProjectService;
  private readonly targets: TrashTargets;
  private readonly audit: AuditService;
  private readonly events: RealtimeBus;

  constructor(
    @Inject(Database) db: Database,
    @Inject(WorkspaceAccess) access: WorkspaceAccess,
    @Inject(ProjectService) projects: ProjectService,
    @Inject(TrashTargets) targets: TrashTargets,
    @Inject(AuditService) audit: AuditService,
    @Inject(RealtimeBus) events: RealtimeBus,
  ) {
    this.db = db;
    this.access = access;
    this.projects = projects;
    this.targets = targets;
    this.audit = audit;
    this.events = events;
  }

  async list(userId: string, ws: string, key: string): Promise<TrashList> {
    const actor = await this.access.actorFor(ws, userId);
    const project = await this.projects.find(actor, key);
    const rows = await this.db.tenant(actor.workspaceId).trashItem.findMany({
      where: { projectId: project.id },
      orderBy: [{ deletedAt: 'desc' }, { id: 'desc' }],
      include: WITH_DELETER,
    });
    return {
      items: rows.map(toItem),
      canPurge: can(actor, 'trash.purge', { workspaceId: actor.workspaceId }),
    };
  }

  async move(
    userId: string,
    ws: string,
    key: string,
    input: MoveToTrashInput,
  ): Promise<TrashItem> {
    const actor = await this.access.actorFor(ws, userId);
    const project = await this.projects.find(actor, key);
    const target = this.targetOf(input.kind);
    this.access.assertCan(actor, target.trashAction);
    const ref = { projectId: project.id, targetId: input.targetId };
    const row = await this.db
      .tenant(actor.workspaceId)
      .$transaction(async (tx) => {
        const at = new Date();
        const label = await target.moveToTrash(tx, ref, at);
        if (label === null) {
          throw notFound('휴지통에 옮길 대상을 찾을 수 없습니다.');
        }
        const item = await tx.trashItem.create({
          data: {
            workspaceId: actor.workspaceId,
            projectId: project.id,
            kind: input.kind,
            targetId: input.targetId,
            label,
            deletedBy: userId,
            deletedAt: at,
          },
          include: WITH_DELETER,
        });
        await this.record(tx, actor, AuditAction.TrashMove, item);
        return item;
      });
    this.publish(actor.workspaceId, row, SseOp.enum.created);
    return toItem(row);
  }

  async restore(
    userId: string,
    ws: string,
    key: string,
    itemId: string,
  ): Promise<void> {
    const actor = await this.access.actorFor(ws, userId);
    const item = await this.findItem(actor, key, itemId);
    const target = this.targetOf(TrashKind.parse(item.kind));
    this.access.assertCan(actor, target.restoreAction);
    await this.db.tenant(actor.workspaceId).$transaction(async (tx) => {
      if (!(await this.takeItem(tx, item))) {
        throw notFound('휴지통 항목을 찾을 수 없습니다.');
      }
      await target.restore(tx, item);
      await this.record(tx, actor, AuditAction.TrashRestore, item);
    });
    this.publish(actor.workspaceId, item, SseOp.enum.deleted);
  }

  async purge(
    userId: string,
    ws: string,
    key: string,
    itemId: string,
  ): Promise<void> {
    const actor = await this.access.authorize(ws, userId, 'trash.purge');
    const item = await this.findItem(actor, key, itemId);
    const target = this.targetOf(TrashKind.parse(item.kind));
    await this.db.tenant(actor.workspaceId).$transaction(async (tx) => {
      if (!(await this.purgeItem(tx, target, item))) {
        throw notFound('휴지통 항목을 찾을 수 없습니다.');
      }
      await this.record(tx, actor, AuditAction.TrashPurge, item);
    });
    this.publish(actor.workspaceId, item, SseOp.enum.deleted);
  }

  /** now 기준 30일 지난 항목을 모든 팀에서 지운다. 감사 로그는 "시스템"(actor 없음). 지운 항목 수를 돌려준다 */
  async purgeExpired(now: Date): Promise<number> {
    const cutoff = retentionCutoff(now);
    let purged = 0;
    for (const workspaceId of await this.db.workspacesWithTrashBefore(
      cutoff,
    )) {
      purged += await this.purgeExpiredIn(workspaceId, cutoff);
    }
    return purged;
  }

  private async purgeExpiredIn(
    workspaceId: string,
    cutoff: Date,
  ): Promise<number> {
    const tenant = this.db.tenant(workspaceId);
    const items = await tenant.trashItem.findMany({
      where: { deletedAt: { lt: cutoff } },
      orderBy: { deletedAt: 'asc' },
    });
    let purged = 0;
    for (const item of items) {
      const kind = TrashKind.safeParse(item.kind);
      const target = kind.success ? this.targets.find(kind.data) : undefined;
      if (!target) {
        continue;
      }
      const done = await tenant.$transaction(async (tx) => {
        if (!(await this.purgeItem(tx, target, item))) {
          return false;
        }
        await this.audit.record(tx, {
          workspaceId,
          actorUserId: null,
          action: AuditAction.TrashExpire,
          targetType: item.kind,
          targetId: item.targetId,
          targetLabel: item.label,
          metadata: { projectId: item.projectId },
        });
        return true;
      });
      if (done) {
        purged += 1;
        this.publish(workspaceId, item, SseOp.enum.deleted);
      }
    }
    return purged;
  }

  /** 항목을 먼저 지워 동시에 같은 항목을 다루는 요청이 한 번만 진행하게 한다. 이미 없으면 false */
  private async takeItem(
    tx: TrashClient,
    item: TrashItemRow,
  ): Promise<boolean> {
    const { count } = await tx.trashItem.deleteMany({ where: { id: item.id } });
    return count > 0;
  }

  /** 대상을 영구 삭제하고, 함께 지운 하위 대상의 휴지통 항목도 지운다 */
  private async purgeItem(
    tx: TrashClient,
    target: TrashTarget,
    item: TrashItemRow,
  ): Promise<boolean> {
    if (!(await this.takeItem(tx, item))) {
      return false;
    }
    const removed = await target.purge(tx, item);
    await tx.trashItem.deleteMany({
      where: { kind: item.kind, targetId: { in: removed } },
    });
    return true;
  }

  private record(
    tx: TrashClient,
    actor: WorkspaceActor,
    action: AuditAction,
    item: TrashItemRow,
  ): Promise<void> {
    return this.audit.record(tx, {
      workspaceId: actor.workspaceId,
      actorUserId: actor.userId,
      action,
      targetType: item.kind,
      targetId: item.targetId,
      targetLabel: item.label,
      metadata: { projectId: item.projectId },
    });
  }

  /** 트랜잭션이 커밋된 뒤에 부른다(ST-11) */
  private publish(workspaceId: string, item: TrashItemRow, op: SseOp): void {
    this.events.publish(
      workspaceId,
      {
        entity: SseEntity.enum.trash,
        op,
        id: item.id,
        projectId: item.projectId,
      },
      auditLogAdded(workspaceId),
    );
  }

  private targetOf(kind: TrashKind): TrashTarget {
    const target = this.targets.find(kind);
    if (!target) {
      throw new AppError(
        ErrorCode.TrashKindUnsupported,
        HttpStatus.NOT_FOUND,
        '이 종류는 아직 휴지통에 넣을 수 없습니다.',
      );
    }
    return target;
  }

  private async findItem(
    actor: WorkspaceActor,
    key: string,
    itemId: string,
  ): Promise<TrashItemRow> {
    const project = await this.projects.find(actor, key);
    const item = await this.db.tenant(actor.workspaceId).trashItem.findFirst({
      where: { id: itemId, projectId: project.id },
    });
    if (!item) {
      throw notFound('휴지통 항목을 찾을 수 없습니다.');
    }
    return item;
  }
}
