import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { can } from '@polaris/policy';
import {
  AuditAction,
  ErrorCode,
  type MoveToTrashInput,
  SseOp,
  type TrashItem,
  TrashKind,
  type TrashList,
} from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import {
  Database,
  type TrashItem as TrashItemRow,
} from '@/infra/prisma/index.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import { TRASH_RETENTION_MS } from '@/modules/trash/trash-expiry.service.ts';
import { TrashSteps } from '@/modules/trash/trash-steps.service.ts';
import {
  WorkspaceAccess,
  type WorkspaceActor,
} from '@/modules/workspace/workspace-access.service.ts';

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
    purgeAt: new Date(
      row.deletedAt.getTime() + TRASH_RETENTION_MS,
    ).toISOString(),
  };
}

function notFound(detail: string): AppError {
  return new AppError(ErrorCode.RequestNotFound, HttpStatus.NOT_FOUND, detail);
}

const ITEM_NOT_FOUND = '휴지통 항목을 찾을 수 없습니다.';

function asTrashActor(actor: WorkspaceActor) {
  return { workspaceId: actor.workspaceId, userId: actor.userId };
}

/** 휴지통 목록(F10) · 옮기기 · 복원 · 영구 삭제(H05) (저장 S-12, 감사 B-7) */
@Injectable()
export class TrashService {
  private readonly db: Database;
  private readonly access: WorkspaceAccess;
  private readonly projects: ProjectService;
  private readonly steps: TrashSteps;

  constructor(
    @Inject(Database) db: Database,
    @Inject(WorkspaceAccess) access: WorkspaceAccess,
    @Inject(ProjectService) projects: ProjectService,
    @Inject(TrashSteps) steps: TrashSteps,
  ) {
    this.db = db;
    this.access = access;
    this.projects = projects;
    this.steps = steps;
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
    const target = this.steps.targetOf(input.kind);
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
        await this.steps.record(
          tx,
          asTrashActor(actor),
          AuditAction.TrashMove,
          item,
        );
        return item;
      });
    this.steps.publish(actor.workspaceId, row, SseOp.enum.created);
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
    const target = this.steps.targetOf(item.kind);
    this.access.assertCan(actor, target.restoreAction);
    await this.db.tenant(actor.workspaceId).$transaction(async (tx) => {
      if (!(await this.steps.takeItem(tx, item))) {
        throw notFound(ITEM_NOT_FOUND);
      }
      await target.restore(tx, item);
      await this.steps.record(
        tx,
        asTrashActor(actor),
        AuditAction.TrashRestore,
        item,
      );
    });
    this.steps.publish(actor.workspaceId, item, SseOp.enum.deleted);
  }

  async purge(
    userId: string,
    ws: string,
    key: string,
    itemId: string,
  ): Promise<void> {
    const actor = await this.access.authorize(ws, userId, 'trash.purge');
    const item = await this.findItem(actor, key, itemId);
    const target = this.steps.targetOf(item.kind);
    await this.db.tenant(actor.workspaceId).$transaction(async (tx) => {
      if (!(await this.steps.purgeItem(tx, target, item))) {
        throw notFound(ITEM_NOT_FOUND);
      }
      await this.steps.record(
        tx,
        asTrashActor(actor),
        AuditAction.TrashPurge,
        item,
      );
    });
    this.steps.publish(actor.workspaceId, item, SseOp.enum.deleted);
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
      throw notFound(ITEM_NOT_FOUND);
    }
    return item;
  }
}
