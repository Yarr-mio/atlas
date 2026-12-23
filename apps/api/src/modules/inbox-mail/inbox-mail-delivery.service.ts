import { Inject, Injectable, Logger } from '@nestjs/common';
import { MAILER, type Mailer } from '@/infra/mail/index.ts';
import {
  INBOX_MAIL_STORE,
  type InboxMailStore,
} from '@/modules/inbox-mail/inbox-mail-store.ts';
import { InboxMailTemplates } from '@/modules/inbox-mail/inbox-mail-templates.ts';
import { mailErrorCode } from '@/modules/inbox-mail/mail-error-code.ts';
import {
  groupBySource,
  type InboxMailGroup,
} from '@/modules/inbox-mail/mail-grouping.ts';
import {
  isAttemptDue,
  isLastAttempt,
  MAIL_MAX_ATTEMPTS,
} from '@/modules/inbox-mail/mail-retry.ts';

/** 등록된 템플릿이 없는 kind의 행에 남기는 오류 코드 */
export const MISSING_TEMPLATE_ERROR = 'MissingTemplate';

/** 받은함 메일 한 차례 발송: 팀마다 보낼 차례인 행을 모아 원천마다 1통씩 보낸다 (알림 3 · 8절) */
@Injectable()
export class InboxMailDelivery {
  private readonly logger = new Logger(InboxMailDelivery.name);
  private readonly store: InboxMailStore;
  private readonly mailer: Mailer;
  private readonly templates: InboxMailTemplates;

  constructor(
    @Inject(INBOX_MAIL_STORE) store: InboxMailStore,
    @Inject(MAILER) mailer: Mailer,
    @Inject(InboxMailTemplates) templates: InboxMailTemplates,
  ) {
    this.store = store;
    this.mailer = mailer;
    this.templates = templates;
  }

  /** 한 팀이 실패해도 다른 팀은 보낸다 */
  async deliverDue(now: Date): Promise<void> {
    for (const workspaceId of await this.store.workspacesWithPending(
      MAIL_MAX_ATTEMPTS,
    )) {
      try {
        await this.deliverIn(workspaceId, now);
      } catch (error) {
        this.logger.error(
          { error: mailErrorCode(error), workspaceId },
          '받은함 메일 발송 실패',
        );
      }
    }
  }

  private async deliverIn(workspaceId: string, now: Date): Promise<void> {
    const items = await this.store.pending(workspaceId, MAIL_MAX_ATTEMPTS);
    const due = items.filter((item) => isAttemptDue(item, now));
    for (const group of groupBySource(due)) {
      await this.deliverGroup(workspaceId, group, now);
    }
  }

  private async deliverGroup(
    workspaceId: string,
    group: InboxMailGroup,
    now: Date,
  ): Promise<void> {
    try {
      const content = await this.templates.compose(group.first);
      if (!content) {
        await this.fail(workspaceId, group, MISSING_TEMPLATE_ERROR, now);
        return;
      }
      await this.mailer.send({ to: group.first.to, ...content });
    } catch (error) {
      await this.fail(workspaceId, group, mailErrorCode(error), now);
      return;
    }
    await this.store.markSent(workspaceId, group.ids, now);
  }

  /** 실패를 남기고, 마지막 시도였으면 더 보내지 않는다는 로그만 남긴다 (받은함 행은 그대로) */
  private async fail(
    workspaceId: string,
    group: InboxMailGroup,
    error: string,
    now: Date,
  ): Promise<void> {
    await this.store.markFailed(workspaceId, group.ids, error, now);
    const attempts = group.first.attempts + 1;
    const log = {
      inboxItemIds: group.ids,
      kind: group.first.kind,
      attempts,
      error,
    };
    if (isLastAttempt(attempts)) {
      this.logger.error(
        log,
        '받은함 메일 다시 시도를 다 했지만 실패, 더 보내지 않음',
      );
    } else {
      this.logger.warn(log, '받은함 메일 발송 실패, 나중에 다시 시도');
    }
  }
}
