import { describe, expect, it } from 'vitest';
import {
  pendingMail,
  UNREGISTERED_KIND,
} from '@/modules/inbox-mail/testing/fake-inbox-mail-store.ts';
import { groupBySource } from '@/modules/inbox-mail/mail-grouping.ts';

describe('groupBySource', () => {
  it('한 사람 · 한 종류 · 한 원천의 행은 한 묶음이다', () => {
    const groups = groupBySource([
      pendingMail({ id: 'a', recipientId: 'u1', sourceId: 's1' }),
      pendingMail({ id: 'b', recipientId: 'u1', sourceId: 's1' }),
      pendingMail({ id: 'c', recipientId: 'u2', sourceId: 's1' }),
      pendingMail({ id: 'd', recipientId: 'u1', sourceId: 's2' }),
      pendingMail({
        id: 'e',
        recipientId: 'u1',
        sourceId: 's1',
        kind: UNREGISTERED_KIND,
      }),
    ]);
    expect(groups.map((group) => group.ids)).toEqual([
      ['a', 'b'],
      ['c'],
      ['d'],
      ['e'],
    ]);
  });
});
