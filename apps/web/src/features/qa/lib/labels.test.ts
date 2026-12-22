import { describe, expect, it } from 'vitest';
import {
  assigneeLabel,
  assigneeNames,
  buildLabel,
  dueOnLabel,
} from '@/features/qa/lib/labels';

const HANEUL = {
  userId: '0193f6b0-0000-7000-8000-000000000001',
  name: '하늘',
};
const SEOYEON = {
  userId: '0193f6b0-0000-7000-8000-000000000002',
  name: '서연',
};

describe('dueOnLabel', () => {
  it('날짜가 있으면 MM/DD, 없으면 줄표', () => {
    expect(dueOnLabel('2026-12-10')).toBe('12/10');
    expect(dueOnLabel('2026-12-06')).toBe('12/06');
    expect(dueOnLabel(null)).toBe('—');
  });
});

describe('assigneeLabel', () => {
  it('한 명이면 이름, 여럿이면 첫 사람 외 나머지 수', () => {
    expect(assigneeLabel([HANEUL])).toBe('하늘');
    expect(assigneeLabel([HANEUL, SEOYEON])).toBe('하늘 외 1');
  });
});

describe('assigneeNames', () => {
  it('상세 머리는 담당 이름을 모두 잇는다', () => {
    expect(assigneeNames([])).toBe('—');
    expect(assigneeNames([HANEUL, SEOYEON])).toBe('하늘 · 서연');
  });
});

describe('buildLabel', () => {
  it('빌드가 없으면 줄표', () => {
    expect(buildLabel(null)).toBe('—');
    expect(buildLabel('')).toBe('—');
    expect(buildLabel('1.4.0 (412)')).toBe('1.4.0 (412)');
  });
});
