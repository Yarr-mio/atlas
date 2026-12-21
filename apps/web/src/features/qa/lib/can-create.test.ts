import { describe, expect, it } from 'vitest';
import { canCreateQa } from '@/features/qa/lib/can-create';

const WORKSPACE = {
  id: '0193a000-0000-7000-8000-0000000000aa',
  slug: 'polaris',
  name: 'Polaris 팀',
  role: 'member' as const,
};

describe('canCreateQa', () => {
  it('팀이 없으면 만들 수 없고, 팀원이면 만들 수 있다', () => {
    expect(canCreateQa(undefined)).toBe(false);
    expect(canCreateQa(WORKSPACE)).toBe(true);
  });
});
