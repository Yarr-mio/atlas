import { Inject, Injectable } from '@nestjs/common';
import { AuditAction, SseOp, TRASH_RETENTION_DAYS } from '@polaris/schema';
import { DAY_MS } from '@/common/time/durations.ts';
import { Database } from '@/infra/prisma/index.ts';
import { TrashSteps } from '@/modules/trash/trash-steps.service.ts';

// 리뷰(2026-12-17): 시간 단위 상수를 common/time/durations로 옮겼다
export const TRASH_RETENTION_MS = TRASH_RETENTION_DAYS * DAY_MS;

/** 30일 정리(저장 S-12). 감사 로그는 "시스템"(actor 없음, B-7) */
@Injectable()
export class TrashExpiry {
  private readonly db: Database;
  private readonly steps: TrashSteps;

  constructor(
    @Inject(Database) db: Database,
    @Inject(TrashSteps) steps: TrashSteps,
  ) {
    this.db = db;
    this.steps = steps;
  }

  /** now 기준 30일 지난 항목을 모든 팀에서 지우고 지운 항목 수를 돌려준다 */
  async purgeExpired(now: Date): Promise<number> {
    const cutoff = new Date(now.getTime() - TRASH_RETENTION_MS);
    let purged = 0;
    for (const workspaceId of await this.db.workspacesWithTrashBefore(cutoff)) {
      purged += await this.purgeIn(workspaceId, cutoff);
    }
    return purged;
  }

  private async purgeIn(workspaceId: string, cutoff: Date): Promise<number> {
    const tenant = this.db.tenant(workspaceId);
    const items = await tenant.trashItem.findMany({
      where: { deletedAt: { lt: cutoff } },
      orderBy: { deletedAt: 'asc' },
    });
    const actor = { workspaceId, userId: null };
    let purged = 0;
    for (const item of items) {
      const target = this.steps.findTarget(item.kind);
      if (!target) {
        continue;
      }
      const done = await tenant.$transaction(async (tx) => {
        if (!(await this.steps.purgeItem(tx, target, item))) {
          return false;
        }
        await this.steps.record(tx, actor, AuditAction.TrashExpire, item);
        return true;
      });
      if (done) {
        purged += 1;
        this.steps.publish(workspaceId, item, SseOp.enum.deleted);
      }
    }
    return purged;
  }
}
