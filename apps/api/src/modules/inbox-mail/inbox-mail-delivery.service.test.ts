import { Logger } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MINUTE_MS } from '@/common/time/durations.ts';
import type { Mailer, MailMessage } from '@/infra/mail/index.ts';
import {
  InboxMailDelivery,
  MISSING_TEMPLATE_ERROR,
} from '@/modules/inbox-mail/inbox-mail-delivery.service.ts';
import { InboxMailTemplates } from '@/modules/inbox-mail/inbox-mail-templates.ts';
import { MAIL_MAX_ATTEMPTS } from '@/modules/inbox-mail/mail-retry.ts';
import {
  FAKE_KIND,
  FakeInboxMailStore,
  fakeTemplate,
  pendingMail,
  UNREGISTERED_KIND,
} from '@/modules/inbox-mail/testing/fake-inbox-mail-store.ts';

const START = new Date('2026-12-21T00:00:00Z');
const TEAM = 'team-a';
const BROKEN_TEAM = 'team-broken';

function at(minutes: number): Date {
  return new Date(START.getTime() + minutes * MINUTE_MS);
}

describe('InboxMailDelivery', () => {
  let store: FakeInboxMailStore;
  let sent: MailMessage[];
  let send: ReturnType<typeof vi.fn<Mailer['send']>>;
  let delivery: InboxMailDelivery;

  beforeEach(() => {
    store = new FakeInboxMailStore();
    sent = [];
    send = vi.fn<Mailer['send']>((message) => {
      sent.push(message);
      return Promise.resolve();
    });
    const templates = new InboxMailTemplates();
    templates.register(FAKE_KIND, fakeTemplate);
    delivery = new InboxMailDelivery(store, { send }, templates);
  });

  it('보낼 행을 템플릿으로 보내고 보냄 표시를 한다', async () => {
    store.add(TEAM, pendingMail({ id: 'a', sourceId: 's1' }));

    await delivery.deliverDue(START);

    expect(sent).toEqual([
      {
        to: 'user-1@example.com',
        subject: '가짜 알림 s1',
        text: '가짜 알림 본문 s1',
      },
    ]);
    expect(store.row('a').sentAt).toEqual(START);
    await delivery.deliverDue(at(1));
    expect(send).toHaveBeenCalledOnce();
  });

  it('한 사람 · 한 원천에는 1통만 보낸다', async () => {
    store.add(TEAM, pendingMail({ id: 'a' }));
    store.add(TEAM, pendingMail({ id: 'b' }));
    store.add(
      TEAM,
      pendingMail({ id: 'c', recipientId: 'user-2', to: 'user-2@example.com' }),
    );

    await delivery.deliverDue(START);

    expect(sent.map((mail) => mail.to)).toEqual([
      'user-1@example.com',
      'user-2@example.com',
    ]);
    expect(store.rows.every((row) => row.sentAt)).toBe(true);
  });

  it('실패하면 1 · 5 · 30분 뒤 다시 시도하고, 3번 다 실패하면 멈춘다', async () => {
    send.mockRejectedValue(new Error('SES 거부'));
    store.add(TEAM, pendingMail({ id: 'a' }));

    await delivery.deliverDue(START);
    expect(store.row('a')).toMatchObject({ attempts: 1, error: 'Error' });

    const schedule: [number, number][] = [
      [1, 2],
      [6, 3],
      [36, 4],
    ];
    let previous = 0;
    for (const [minute, attempts] of schedule) {
      await delivery.deliverDue(new Date(at(minute).getTime() - 1));
      expect(store.row('a').attempts).toBe(attempts - 1);
      await delivery.deliverDue(at(minute));
      expect(store.row('a').attempts).toBe(attempts);
      previous = minute;
    }

    expect(store.row('a').attempts).toBe(MAIL_MAX_ATTEMPTS);
    await delivery.deliverDue(at(previous + 24 * 60));
    expect(send).toHaveBeenCalledTimes(MAIL_MAX_ATTEMPTS);
    expect(store.row('a').sentAt).toBeNull();
  });

  it('실패 뒤 다시 시도에서 성공하면 보냄 표시를 한다', async () => {
    send.mockRejectedValueOnce(new Error('잠깐 실패'));
    store.add(TEAM, pendingMail({ id: 'a' }));

    await delivery.deliverDue(START);
    await delivery.deliverDue(at(1));

    expect(store.row('a')).toMatchObject({ attempts: 1, sentAt: at(1) });
  });

  it('실패하면 오류 원문 대신 오류 이름 · 코드만 저장하고 로그에도 원문을 남기지 않는다', async () => {
    const address = 'user-1@example.com';
    const rejected = Object.assign(
      new Error(`Email address is not verified: ${address}`),
      { name: 'MessageRejected', code: 'EENVELOPE' },
    );
    send.mockRejectedValue(rejected);
    const warn = vi
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => {});
    store.add(TEAM, pendingMail({ id: 'a', to: address }));

    await delivery.deliverDue(START);

    expect(store.row('a').error).toBe('MessageRejected:EENVELOPE');
    expect(warn).toHaveBeenCalled();
    expect(JSON.stringify(warn.mock.calls)).not.toContain(address);
    warn.mockRestore();
  });

  it('템플릿이 없는 kind는 보내지 않고 실패로 남긴다', async () => {
    store.add(TEAM, pendingMail({ id: 'a', kind: UNREGISTERED_KIND }));

    await delivery.deliverDue(START);

    expect(send).not.toHaveBeenCalled();
    expect(store.row('a')).toMatchObject({
      attempts: 1,
      error: MISSING_TEMPLATE_ERROR,
    });
  });

  it('한 팀에서 오류가 나도 다른 팀은 보낸다', async () => {
    store.add(BROKEN_TEAM, pendingMail({ id: 'x' }));
    store.add(TEAM, pendingMail({ id: 'a' }));
    const pending = store.pending.bind(store);
    vi.spyOn(store, 'pending').mockImplementation(async (workspaceId, max) => {
      if (workspaceId === BROKEN_TEAM) {
        throw new Error('DB 오류');
      }
      return pending(workspaceId, max);
    });

    await delivery.deliverDue(START);

    expect(store.row('a').sentAt).toEqual(START);
    expect(store.row('x').sentAt).toBeNull();
  });
});
