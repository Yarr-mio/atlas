import { describe, expect, it } from 'vitest';
import { ownerNames } from '@/editors/environment/lib/owner-names';

const MEMBERS = [
  { userId: 'a', name: '민석' },
  { userId: 'b', name: '준호' },
];

describe('ownerNames', () => {
  it.each([
    [[], null],
    [['b'], '준호'],
    [['a', 'b'], '전원'],
    [['b', 'gone'], '준호, 나간 팀원'],
  ])('%j → %s', (owners, text) => {
    expect(ownerNames(owners, MEMBERS)).toBe(text);
  });

  it('혼자인 팀은 이름으로 보인다', () => {
    expect(ownerNames(['a'], MEMBERS.slice(0, 1))).toBe('민석');
  });
});
