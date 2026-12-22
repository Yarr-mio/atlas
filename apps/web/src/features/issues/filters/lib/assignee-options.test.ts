import { describe, expect, it } from 'vitest';
import {
  assigneeOptions,
  assigneeSummary,
  toggleAssignee,
} from '@/features/issues/filters/lib/assignee-options';

const ME_ID = '00000000-0000-4000-8000-000000000001';
const JIEUN = '00000000-0000-4000-8000-000000000002';
const GONE = '00000000-0000-4000-8000-000000000009';
const PEOPLE = {
  members: [
    { userId: ME_ID, name: '민석' },
    { userId: JIEUN, name: '지은' },
  ],
  meId: ME_ID,
};

const checkedOf = (chosen: string[]) =>
  assigneeOptions(chosen, PEOPLE)
    .filter(({ checked }) => checked)
    .map(({ label }) => label);

describe('담당 고르기(G06)', () => {
  it('나 · 팀원 · 담당 없음 순서이고, 나간 팀원은 골라져 있을 때만 보인다', () => {
    expect(assigneeOptions([], PEOPLE).map(({ label }) => label)).toEqual([
      '민석 (나)',
      '지은',
      '담당 없음',
    ]);
    expect(checkedOf([GONE, JIEUN])).toEqual(['지은', '나간 팀원']);
  });

  it('남이 내 id로 공유한 주소는 "나"가 골라진 것으로 읽고, 끄면 빠진다', () => {
    const [me] = assigneeOptions([ME_ID, JIEUN], PEOPLE);
    expect(me).toMatchObject({ value: 'me', checked: true });
    expect(toggleAssignee([ME_ID, JIEUN], me!, ME_ID)).toEqual([JIEUN]);
  });

  it('머리 칸 글은 전체 · 한 명 · 여러 명', () => {
    const summary = (chosen: string[]) =>
      assigneeSummary(assigneeOptions(chosen, PEOPLE));
    expect(summary([])).toBe('담당: 전체');
    expect(summary(['me'])).toBe('담당: 나');
    expect(summary(['none'])).toBe('담당: 없음');
    expect(summary([JIEUN, 'none'])).toBe('담당: 지은 외 1');
  });

  it('팀원을 아직 못 읽었으면 나간 팀원으로 단정하지 않는다', () => {
    expect(
      assigneeOptions([JIEUN], { members: undefined, meId: ME_ID }).map(
        ({ label }) => label,
      ),
    ).toEqual(['나', '담당 없음']);
  });
});
