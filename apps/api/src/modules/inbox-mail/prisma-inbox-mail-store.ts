import { Inject, Injectable } from '@nestjs/common';
import { Database } from '@/infra/prisma/index.ts';
import type {
  InboxMailStore,
  PendingInboxMail,
} from '@/modules/inbox-mail/inbox-mail-store.ts';
import { INBOX_SOURCE } from '@/modules/inbox/inbox-source.ts';

/** 메일을 보내야 하는데 아직 안 보낸 행 (inbox_item_email_pending_idx) */
function pendingWhere(maxAttempts: number) {
  return {
    emailRequired: true,
    emailSentAt: null,
    emailAttempts: { lt: maxAttempts },
  };
}

/** inbox_item 메일 칸 어댑터. 마지막 시도 시각은 실패 표시 때 함께 쓰는 updated_at이다 */
@Injectable()
export class PrismaInboxMailStore implements InboxMailStore {
  private readonly db: Database;

  constructor(@Inject(Database) db: Database) {
    this.db = db;
  }

  workspacesWithPending(maxAttempts: number): Promise<string[]> {
    return this.db.workspacesWithPendingInboxMail(maxAttempts);
  }

  async pending(
    workspaceId: string,
    maxAttempts: number,
  ): Promise<PendingInboxMail[]> {
    const rows = await this.db.tenant(workspaceId).inboxItem.findMany({
      where: pendingWhere(maxAttempts),
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        recipientId: true,
        kind: true,
        versionApprovalId: true,
        commentMessageId: true,
        issueId: true,
        statusUpdateId: true,
        qaCaseId: true,
        changeNoticeId: true,
        bugReportId: true,
        emailAttempts: true,
        updatedAt: true,
        recipient: { select: { user: { select: { email: true } } } },
      },
    });
    return rows.map((row) => ({
      id: row.id,
      workspaceId,
      recipientId: row.recipientId,
      to: row.recipient.user.email,
      kind: row.kind,
      sourceId: row[INBOX_SOURCE[row.kind]] ?? row.id,
      attempts: row.emailAttempts,
      lastAttemptAt: row.emailAttempts > 0 ? row.updatedAt : null,
    }));
  }

  async markSent(
    workspaceId: string,
    ids: string[],
    sentAt: Date,
  ): Promise<void> {
    await this.db.tenant(workspaceId).inboxItem.updateMany({
      where: { id: { in: ids }, emailSentAt: null },
      data: { emailSentAt: sentAt, emailError: null },
    });
  }

  async markFailed(
    workspaceId: string,
    ids: string[],
    error: string,
    failedAt: Date,
  ): Promise<void> {
    await this.db.tenant(workspaceId).inboxItem.updateMany({
      where: { id: { in: ids } },
      data: {
        emailError: error,
        emailAttempts: { increment: 1 },
        updatedAt: failedAt,
      },
    });
  }
}
