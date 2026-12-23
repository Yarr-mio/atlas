import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { MINUTE_MS } from '@/common/time/durations.ts';
import { InboxMailDelivery } from '@/modules/inbox-mail/inbox-mail-delivery.service.ts';
import { InboxMailSchedule } from '@/modules/inbox-mail/inbox-mail-schedule.service.ts';
import {
  INBOX_MAIL_STORE,
  type InboxMailStore,
} from '@/modules/inbox-mail/inbox-mail-store.ts';
import { InboxMailTemplates } from '@/modules/inbox-mail/inbox-mail-templates.ts';
import { MAIL_MAX_ATTEMPTS } from '@/modules/inbox-mail/mail-retry.ts';
import {
  FAKE_KIND,
  fakeContent,
  fakeTemplate,
  pendingMail,
} from '@/modules/inbox-mail/testing/fake-inbox-mail-store.ts';
import { InboxFixture } from './support/inbox-fixture.ts';
import type { VersionTeam } from './support/version-fixture.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const DAY_MINUTES = 24 * 60;

let t: InboxFixture;
let delivery: InboxMailDelivery;

beforeAll(async () => {
  t = await InboxFixture.start();
  const app = t.fx.auth.app;
  app.get(InboxMailSchedule).onApplicationShutdown();
  app.get(InboxMailTemplates).register(FAKE_KIND, fakeTemplate);
  delivery = app.get(InboxMailDelivery);
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await t.stop();
});

function minutesAfter(start: Date, minutes: number): Date {
  return new Date(start.getTime() + minutes * MINUTE_MS);
}

/** 승인으로 writer에게 생긴 받은함 행을 메일 대상으로 바꾼다 */
async function mailTeam() {
  const team = await t.approvalTeam();
  await t.approve(team.approver, team.versionId);
  await t
    .tenant(team.writer)
    .inboxItem.updateMany({ data: { emailRequired: true } });
  const [row] = await t.rowsOf(team.writer);
  if (!row) {
    throw new Error('받은함 행이 없습니다');
  }
  return { ...team, row, sourceId: row.versionApprovalId ?? '' };
}

async function emailOf(team: VersionTeam): Promise<string> {
  const user = await t.fx.testDb.db.global.user.findUniqueOrThrow({
    where: { id: team.userId },
  });
  return user.email;
}

function mailsAbout(sourceId: string) {
  return t.fx.auth.mailer.sent.filter(({ subject }) =>
    subject.includes(sourceId),
  );
}

describe('받은함 메일 예약 발송 (알림 노트 3 · 8절)', () => {
  it('email_required 행은 보내고 email_sent_at을 채운다. 아니면 보내지 않는다', async () => {
    const { writer, approver, versionId, row, sourceId } = await mailTeam();
    await t.revoke(approver, versionId);
    const now = new Date();

    await delivery.deliverDue(now);

    expect(mailsAbout(sourceId)).toEqual([
      {
        to: await emailOf(writer),
        ...fakeContent(pendingMail({ sourceId })),
      },
    ]);
    const rows = await t.rowsOf(writer);
    expect(rows.find(({ id }) => id === row.id)?.emailSentAt).toEqual(now);
    const revoked = rows.find(({ id }) => id !== row.id);
    expect(revoked).toMatchObject({ emailRequired: false, emailSentAt: null });

    await delivery.deliverDue(minutesAfter(now, DAY_MINUTES));
    expect(mailsAbout(sourceId)).toHaveLength(1);
  });

  it('실패하면 email_attempts가 늘고, 3번 다시 시도해도 실패하면 더 보내지 않는다', async () => {
    const { writer, row, sourceId } = await mailTeam();
    const send = vi
      .spyOn(t.fx.auth.mailer, 'send')
      .mockRejectedValue(new Error('발송 실패'));
    const start = new Date();
    const attemptsOf = async () =>
      (await t.rowsOf(writer)).find(({ id }) => id === row.id);
    try {
      await delivery.deliverDue(start);
      expect(await attemptsOf()).toMatchObject({
        emailAttempts: 1,
        emailError: 'Error',
        emailSentAt: null,
      });
      for (const [minute, attempts] of [
        [1, 2],
        [6, 3],
        [36, 4],
      ] as const) {
        await delivery.deliverDue(minutesAfter(start, minute - 1));
        expect((await attemptsOf())?.emailAttempts).toBe(attempts - 1);
        await delivery.deliverDue(minutesAfter(start, minute));
        expect((await attemptsOf())?.emailAttempts).toBe(attempts);
      }
      const calls = send.mock.calls.length;
      await delivery.deliverDue(minutesAfter(start, DAY_MINUTES));
      expect(send.mock.calls.length).toBe(calls);
      expect(await attemptsOf()).toMatchObject({
        emailAttempts: MAIL_MAX_ATTEMPTS,
        emailSentAt: null,
        resolvedAt: null,
      });
    } finally {
      send.mockRestore();
    }
    expect(mailsAbout(sourceId)).toEqual([]);
  });

  it('팀마다 테넌트 클라이언트로 보내고 다른 팀 행이 섞이지 않는다', async () => {
    const teamA = await mailTeam();
    const teamB = await mailTeam();
    const store = t.fx.auth.app.get<InboxMailStore>(INBOX_MAIL_STORE);
    const workspaceA = teamA.writer.target.workspaceId;

    const pendingA = await store.pending(workspaceA, MAIL_MAX_ATTEMPTS);
    expect(pendingA.map(({ id }) => id)).toEqual([teamA.row.id]);
    await store.markSent(workspaceA, [teamB.row.id], new Date());
    await store.markFailed(workspaceA, [teamB.row.id], '다른 팀', new Date());
    expect((await t.rowsOf(teamB.writer))[0]).toMatchObject({
      emailSentAt: null,
      emailAttempts: 0,
      emailError: null,
    });

    await delivery.deliverDue(new Date());

    expect(mailsAbout(teamA.sourceId).map(({ to }) => to)).toEqual([
      await emailOf(teamA.writer),
    ]);
    expect(mailsAbout(teamB.sourceId).map(({ to }) => to)).toEqual([
      await emailOf(teamB.writer),
    ]);
  });
});
