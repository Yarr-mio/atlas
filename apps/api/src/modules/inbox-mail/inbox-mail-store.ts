import type { InboxKind } from '@polaris/schema';

/** 메일을 보내야 하는데 아직 안 보낸 받은함 행 하나 */
export interface PendingInboxMail {
  id: string;
  workspaceId: string;
  recipientId: string;
  /** 받는 사람 주소. 로그에 남기지 않는다 */
  to: string;
  kind: InboxKind;
  /** 원천 행 id (change_notice 등). 한 사람 · 한 종류 · 한 원천에 메일 1통 */
  sourceId: string;
  /** 지금까지 실패한 시도 수 */
  attempts: number;
  /** 마지막 시도 시각. 아직 시도하지 않았으면 null */
  lastAttemptAt: Date | null;
}

/** 받은함 메일 칸을 읽고 쓰는 포트. 모든 쓰기는 그 팀 범위 안에서만 한다 */
export interface InboxMailStore {
  /** 보낼 행이 남은 팀 (시도 수가 maxAttempts보다 적은 행만 센다) */
  workspacesWithPending(maxAttempts: number): Promise<string[]>;
  /** 한 팀에서 보낼 행 모으기 (시도 수가 maxAttempts보다 적은 것만) */
  pending(
    workspaceId: string,
    maxAttempts: number,
  ): Promise<PendingInboxMail[]>;
  /** 보냄 표시 */
  markSent(workspaceId: string, ids: string[], sentAt: Date): Promise<void>;
  /** 실패 표시: 오류를 남기고 시도 수를 하나 올린다 */
  markFailed(
    workspaceId: string,
    ids: string[],
    error: string,
    failedAt: Date,
  ): Promise<void>;
}

export const INBOX_MAIL_STORE = Symbol('INBOX_MAIL_STORE');
