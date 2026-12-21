import { describe, expect, it, vi } from 'vitest';
import type { InboxMailDelivery } from '@/modules/inbox-mail/inbox-mail-delivery.service.ts';
import { InboxMailSchedule } from '@/modules/inbox-mail/inbox-mail-schedule.service.ts';

describe('InboxMailSchedule', () => {
  it('앞선 발송이 끝나기 전에는 다음 발송을 시작하지 않는다', async () => {
    let finish = (): void => undefined;
    const deliverDue = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const schedule = new InboxMailSchedule({
      deliverDue,
    } as unknown as InboxMailDelivery);

    const first = schedule.run();
    await schedule.run();
    expect(deliverDue).toHaveBeenCalledOnce();

    finish();
    await first;
    const next = schedule.run();
    expect(deliverDue).toHaveBeenCalledTimes(2);
    finish();
    await next;
  });
});
