import type { QaCase } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  assigneeLabel,
  assigneeNames,
  buildLabel,
  detailMetaLine,
  dueOnLabel,
  targetNames,
  QA_STATUS_TONE,
} from '@/features/qa/lib/labels';

const HANEUL = {
  userId: '0193f6b0-0000-7000-8000-000000000001',
  name: '하늘',
};
const SEOYEON = {
  userId: '0193f6b0-0000-7000-8000-000000000002',
  name: '서연',
};

const CASE: QaCase = {
  id: '0193f6b0-0000-7000-8000-000000000010',
  seq: 3,
  key: 'QA-3',
  name: '공고 저장',
  scale: 'full',
  status: 'first_test',
  dueOn: null,
  build: null,
  refs: [],
  targets: [],
  assignees: [HANEUL],
  createdBy: HANEUL,
  createdAt: '2026-12-10T00:00:00.000Z',
  updatedAt: '2026-12-10T00:00:00.000Z',
};

describe('QA_STATUS_TONE', () => {
  it('준비는 회색, 완료는 초록이다', () => {
    expect(QA_STATUS_TONE.preparing).toBe('neutral');
    expect(QA_STATUS_TONE.in_progress).toBe('info');
    expect(QA_STATUS_TONE.first_test).toBe('review');
    expect(QA_STATUS_TONE.second_test).toBe('warning');
    expect(QA_STATUS_TONE.awaiting_confirmation).toBe('danger');
    expect(QA_STATUS_TONE.done).toBe('success');
  });
});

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

describe('targetNames', () => {
  it('대상 이름을 가운뎃점으로 잇고 빈 값은 뺀다', () => {
    expect(targetNames([])).toBe('');
    expect(targetNames(['FR-01', '', '흐름 회원가입'])).toBe(
      'FR-01 · 흐름 회원가입',
    );
  });
});

describe('detailMetaLine', () => {
  it('값이 없는 빌드, 마감은 줄에서 뺀다', () => {
    expect(detailMetaLine(CASE)).toBe('담당 하늘 · 지정 하늘');
    expect(
      detailMetaLine({ ...CASE, build: '1.4.0 (412)', dueOn: '2026-12-10' }),
    ).toBe('담당 하늘 · 지정 하늘 · 빌드 1.4.0 (412) · 마감 12/10');
  });
});
