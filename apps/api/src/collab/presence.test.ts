import { randomUUID } from 'node:crypto';
import { PresenceColor } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { pickPresenceColor } from '@/collab/presence.ts';

describe('pickPresenceColor', () => {
  it('다른 사람이 쓰지 않는 색을 고른다', () => {
    const others = [{ userId: randomUUID(), presenceColor: 'green' as const }];
    expect(pickPresenceColor(randomUUID(), others)).toBe('violet');
  });

  it('같은 사람의 다른 연결과 같은 색을 쓴다', () => {
    const userId = randomUUID();
    const others = [
      { userId: randomUUID(), presenceColor: 'green' as const },
      { userId, presenceColor: 'amber' as const },
    ];
    expect(pickPresenceColor(userId, others)).toBe('amber');
  });

  it('색이 모자라도 목록 안의 색을 고른다', () => {
    const others = PresenceColor.options.map((presenceColor) => ({
      userId: randomUUID(),
      presenceColor,
    }));
    expect(PresenceColor.options).toContain(
      pickPresenceColor(randomUUID(), others),
    );
  });
});
