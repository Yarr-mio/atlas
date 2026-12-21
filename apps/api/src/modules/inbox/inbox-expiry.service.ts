import { Inject, Injectable } from '@nestjs/common';
import { DAY_MS } from '@/common/time/durations.ts';
import { Database } from '@/infra/prisma/index.ts';

/** 해결된 행을 지우기까지 둘 날 수(알림 노트 2절). 미해결은 기간 없이 남는다 */
export const INBOX_RESOLVED_RETENTION_DAYS = 90;
export const INBOX_RESOLVED_RETENTION_MS =
  INBOX_RESOLVED_RETENTION_DAYS * DAY_MS;

/** 해결 후 90일 지난 받은함 행을 지운다. 원천(승인 기록 등)은 그대로 둔다 */
@Injectable()
export class InboxExpiry {
  private readonly db: Database;

  constructor(@Inject(Database) db: Database) {
    this.db = db;
  }

  /** now 기준 90일 전에 해결된 행을 모든 팀에서 지우고 지운 수를 돌려준다 */
  async purgeExpired(now: Date): Promise<number> {
    const cutoff = new Date(now.getTime() - INBOX_RESOLVED_RETENTION_MS);
    let purged = 0;
    for (const workspaceId of await this.db.workspacesWithInboxResolvedBefore(
      cutoff,
    )) {
      const { count } = await this.db
        .tenant(workspaceId)
        .inboxItem.deleteMany({ where: { resolvedAt: { lt: cutoff } } });
      purged += count;
    }
    return purged;
  }
}
