import { describe, expect, it } from 'vitest';
import { inboxRecipients } from '@/modules/inbox/inbox-delivery.ts';

describe('inboxRecipients', () => {
  it('겹친 후보는 한 번, 한 사람 본인은 뺀다', () => {
    expect(inboxRecipients(['a', 'b', 'a', 'actor'], 'actor')).toEqual([
      'a',
      'b',
    ]);
  });

  it('한 사람이 없으면(시스템) 후보 그대로다', () => {
    expect(inboxRecipients(['a'], null)).toEqual(['a']);
  });
});
