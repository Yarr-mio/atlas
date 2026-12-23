import { describe, expect, it } from 'vitest';
import { referenceGroups } from './reference-groups.ts';

const groupsOf = (
  refs: Readonly<Record<string, readonly string[]>>,
  ids = Object.keys(refs),
) => referenceGroups(ids, (id) => refs[id] ?? []).map((group) => group.sort());

describe('서로 가리키는 항목 묶기', () => {
  it('가리켜지는 묶음이 먼저 나오고, 서로 가리키면 한 묶음이다', () => {
    const refs = { a: ['b'], b: ['c', 'd'], c: ['b'], d: [], e: ['e', 'a'] };
    expect(groupsOf(refs)).toEqual([['d'], ['b', 'c'], ['a'], ['e']]);
  });

  it('어느 항목부터 보아도 같은 묶음이다', () => {
    const refs = { a: ['b'], b: ['c'], c: ['a', 'd'], d: ['e'], e: ['d'] };
    const expected = [
      ['d', 'e'],
      ['a', 'b', 'c'],
    ];
    expect(groupsOf(refs)).toEqual(expected);
    expect(groupsOf(refs, ['e', 'c', 'b', 'd', 'a'])).toEqual(expected);
  });

  it('길게 이어진 참조도 스택을 넘기지 않는다', () => {
    const LENGTH = 50_000;
    const ids = Array.from({ length: LENGTH }, (_, index) => `${index}`);
    const groups = referenceGroups(ids, (id) => {
      const following = Number(id) + 1;
      return following < LENGTH ? [`${following}`] : [];
    });
    expect(groups).toHaveLength(LENGTH);
    expect(groups[0]).toEqual([`${LENGTH - 1}`]);
  });
});
