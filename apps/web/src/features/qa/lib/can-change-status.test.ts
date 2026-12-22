import type { QaCase } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { canChangeQaStatus } from '@/features/qa/lib/can-change-status';

const HANEUL = '0193f6b0-0000-7000-8000-000000000001';
const SEOYEON = '0193f6b0-0000-7000-8000-000000000002';
const OTHER = '0193f6b0-0000-7000-8000-000000000003';

const ITEM: QaCase = {
  id: '0193f6b0-0000-7000-8000-000000000010',
  seq: 1,
  key: 'QA-1',
  name: '로그인 흐름',
  scale: 'full',
  status: 'preparing',
  dueOn: null,
  build: null,
  refs: [],
  targets: [],
  assignees: [{ userId: SEOYEON, name: '서연' }],
  createdBy: { userId: HANEUL, name: '하늘' },
  createdAt: '2026-12-10T00:00:00.000Z',
  updatedAt: '2026-12-10T00:00:00.000Z',
};

describe('canChangeQaStatus', () => {
  it('담당자와 지정자만 진행 상태를 바꾼다', () => {
    expect(canChangeQaStatus(HANEUL, ITEM)).toBe(true);
    expect(canChangeQaStatus(SEOYEON, ITEM)).toBe(true);
    expect(canChangeQaStatus(OTHER, ITEM)).toBe(false);
    expect(canChangeQaStatus(undefined, ITEM)).toBe(false);
  });
});
