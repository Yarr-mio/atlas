import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { InboxKind } from '@polaris/schema';
import { ENV } from '@/common/env/env.module.ts';
import type { Env } from '@/common/env/env.ts';
import { Database } from '@/infra/prisma/index.ts';
import {
  type ChangeNoticeMailInput,
  planChangeMail,
  scheduleImpactMail,
  versionsUrl,
} from '@/modules/change-notice/change-notice-mail.ts';
import { readNoticeAnchors } from '@/modules/change-notice/notice-anchors.ts';
import {
  CHANGE_NOTICE_SELECT,
  toPlanChangeTarget,
} from '@/modules/change-notice/plan-change-target.ts';
import type { PendingInboxMail } from '@/modules/inbox-mail/inbox-mail-store.ts';
import {
  type InboxMailContent,
  InboxMailTemplates,
} from '@/modules/inbox-mail/inbox-mail-templates.ts';

/** 기획 변경 · 일정 영향 메일을 예약 발송(inbox-mail)에 등록한다. 내용은 보낼 때 받은함과 같은 값을 읽는다 */
@Injectable()
export class ChangeNoticeMailer implements OnModuleInit {
  private readonly db: Database;
  private readonly templates: InboxMailTemplates;
  private readonly appOrigin: string;

  constructor(
    @Inject(Database) db: Database,
    @Inject(InboxMailTemplates) templates: InboxMailTemplates,
    @Inject(ENV) env: Pick<Env, 'APP_ORIGIN'>,
  ) {
    this.db = db;
    this.templates = templates;
    this.appOrigin = env.APP_ORIGIN;
  }

  onModuleInit(): void {
    this.register(InboxKind.enum.plan_change, planChangeMail);
    this.register(InboxKind.enum.schedule_impact, scheduleImpactMail);
  }

  private register(
    kind: InboxKind,
    mail: (input: ChangeNoticeMailInput) => InboxMailContent,
  ): void {
    this.templates.register(kind, async (item) => {
      const input = await this.read(item);
      return input && mail(input);
    });
  }

  /** 원천 행이 없으면 null */
  private async read({
    id,
    workspaceId,
  }: PendingInboxMail): Promise<ChangeNoticeMailInput | null> {
    const tenant = this.db.tenant(workspaceId);
    const row = await tenant.inboxItem.findFirst({
      where: { id },
      select: {
        actor: { select: { name: true } },
        workspace: { select: { slug: true } },
        changeNotice: { select: CHANGE_NOTICE_SELECT },
      },
    });
    if (!row?.changeNotice) {
      return null;
    }
    const target = toPlanChangeTarget(
      row.changeNotice,
      await readNoticeAnchors(tenant, [row.changeNotice]),
    );
    return {
      target,
      actorName: row.actor?.name ?? null,
      url: versionsUrl(this.appOrigin, row.workspace.slug, target),
    };
  }
}
