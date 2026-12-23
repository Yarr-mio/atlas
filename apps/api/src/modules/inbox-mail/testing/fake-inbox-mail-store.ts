import { InboxKind } from '@polaris/schema';
import type {
  InboxMailStore,
  PendingInboxMail,
} from '@/modules/inbox-mail/inbox-mail-store.ts';
import type { InboxMailTemplate } from '@/modules/inbox-mail/inbox-mail-templates.ts';

/** 테스트용 가짜 kind: 메일을 보내지 않는 kind에 가짜 템플릿을 등록한다. */
export const FAKE_KIND = InboxKind.enum.version_approved;
/** 템플릿을 등록하지 않는 kind */
export const UNREGISTERED_KIND = InboxKind.enum.version_approval_revoked;

export const fakeContent = ({ sourceId }: PendingInboxMail) => ({
  subject: `가짜 알림 ${sourceId}`,
  text: `가짜 알림 본문 ${sourceId}`,
});

export const fakeTemplate: InboxMailTemplate = (item) =>
  Promise.resolve(fakeContent(item));

export function pendingMail(
  overrides: Partial<PendingInboxMail> = {},
): PendingInboxMail {
  return {
    id: 'item-1',
    workspaceId: 'team-1',
    recipientId: 'user-1',
    to: 'user-1@example.com',
    kind: FAKE_KIND,
    sourceId: 'source-1',
    attempts: 0,
    lastAttemptAt: null,
    ...overrides,
  };
}

interface FakeRow extends PendingInboxMail {
  sentAt: Date | null;
  error: string | null;
}

/** 메모리 안 받은함 메일 칸 */
export class FakeInboxMailStore implements InboxMailStore {
  readonly rows: FakeRow[] = [];

  add(workspaceId: string, item: PendingInboxMail): void {
    this.rows.push({ ...item, workspaceId, sentAt: null, error: null });
  }

  row(id: string): FakeRow {
    const found = this.rows.find((row) => row.id === id);
    if (!found) {
      throw new Error(`없는 행: ${id}`);
    }
    return found;
  }

  workspacesWithPending(maxAttempts: number): Promise<string[]> {
    return Promise.resolve([
      ...new Set(
        this.rows
          .filter((row) => !row.sentAt && row.attempts < maxAttempts)
          .map((row) => row.workspaceId),
      ),
    ]);
  }

  pending(
    workspaceId: string,
    maxAttempts: number,
  ): Promise<PendingInboxMail[]> {
    const rows = this.rows
      .filter(
        (row) =>
          row.workspaceId === workspaceId &&
          !row.sentAt &&
          row.attempts < maxAttempts,
      )
      .map((row) => ({ ...row }));
    return Promise.resolve(rows);
  }

  markSent(workspaceId: string, ids: string[], sentAt: Date): Promise<void> {
    for (const row of this.inScope(workspaceId, ids)) {
      row.sentAt = sentAt;
    }
    return Promise.resolve();
  }

  markFailed(
    workspaceId: string,
    ids: string[],
    error: string,
    failedAt: Date,
  ): Promise<void> {
    for (const row of this.inScope(workspaceId, ids)) {
      row.error = error;
      row.attempts += 1;
      row.lastAttemptAt = failedAt;
    }
    return Promise.resolve();
  }

  private inScope(workspaceId: string, ids: string[]): FakeRow[] {
    return this.rows.filter(
      (row) => row.workspaceId === workspaceId && ids.includes(row.id),
    );
  }
}
