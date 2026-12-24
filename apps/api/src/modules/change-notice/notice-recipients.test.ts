import { describe, expect, it } from 'vitest';
import { noticeRecipients } from '@/modules/change-notice/notice-recipients.ts';

const ACTOR = 'a';

describe('받는 사람 계산 (CD-21)', () => {
  it('개발 담당과 연결 문서 담당이 겹쳐도 한 사람은 한 번이고, 이어진 항목이 모두 담긴다', () => {
    const recipients = noticeRecipients(
      [
        { anchorId: 'fr-1', ownerIds: ['b', 'c', 'b'] },
        { anchorId: 'fr-2', ownerIds: ['c', 'd'] },
      ],
      ACTOR,
    );
    expect([...recipients]).toEqual([
      ['b', ['fr-1']],
      ['c', ['fr-1', 'fr-2']],
      ['d', ['fr-2']],
    ]);
  });

  it('태그 · 복원한 사람은 담당이어도 받지 않는다', () => {
    const recipients = noticeRecipients(
      [{ anchorId: 'fr-1', ownerIds: [ACTOR, 'b'] }],
      ACTOR,
    );
    expect([...recipients.keys()]).toEqual(['b']);
  });

  it('담당이 없으면 아무도 없다', () => {
    expect(
      noticeRecipients([{ anchorId: 'fr-3', ownerIds: [] }], ACTOR).size,
    ).toBe(0);
    expect(noticeRecipients([], ACTOR).size).toBe(0);
  });
});
