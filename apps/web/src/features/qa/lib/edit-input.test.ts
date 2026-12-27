import type { LinkTarget, QaCase } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  changedQaCaseInput,
  formFromQaCase,
} from '@/features/qa/lib/edit-input';

const HANEUL = '0193f6b0-0000-7000-8000-000000000001';
const SEOYEON = '0193f6b0-0000-7000-8000-000000000002';

function target(itemKey: string, deleted = false): LinkTarget {
  return {
    documentId: '0193f6b0-0000-7000-8000-0000000000d1',
    itemKey,
    documentKind: 'prd',
    kind: 'requirement',
    label: '로그인',
    code: 'FR-01',
    deleted,
  };
}

const LOGIN = target('0193f6b0-0000-7000-8000-0000000000d2');
const GONE = target('0193f6b0-0000-7000-8000-0000000000d3', true);

const CASE: QaCase = {
  id: '0193f6b0-0000-7000-8000-000000000010',
  seq: 3,
  key: 'QA-3',
  name: '로그인 흐름',
  scale: 'full',
  status: 'first_test',
  dueOn: '2026-12-10',
  build: '1.4.0',
  refs: ['feat/login'],
  targets: [GONE],
  assignees: [
    { userId: HANEUL, name: '하늘' },
    { userId: SEOYEON, name: '서연' },
  ],
  createdBy: { userId: HANEUL, name: '하늘' },
  createdAt: '2026-12-10T00:00:00.000Z',
  updatedAt: '2026-12-10T00:00:00.000Z',
};
const FORM = formFromQaCase(CASE);

describe('changedQaCaseInput', () => {
  it('바꾼 칸이 없으면 보낼 내용이 없다', () => {
    expect(changedQaCaseInput(FORM, FORM)).toBeNull();
    expect(
      changedQaCaseInput(FORM, {
        ...FORM,
        name: ' 로그인 흐름 ',
        assigneeIds: [SEOYEON, HANEUL],
      }),
    ).toBeNull();
  });

  it('바꾼 칸만 보내고 비운 마감과 빌드는 null로 보낸다', () => {
    expect(
      changedQaCaseInput(FORM, { ...FORM, dueOn: '', build: ' ' }),
    ).toEqual({ dueOn: null, build: null });
    expect(
      changedQaCaseInput(FORM, { ...FORM, scale: 'light', name: '가입' }),
    ).toEqual({ scale: 'light', name: '가입' });
  });

  it('저장된 개발 문서 이름을 남기고 새로 고른 이름을 더한다', () => {
    expect(
      changedQaCaseInput(FORM, {
        ...FORM,
        refs: [...FORM.refs, { kind: 'branch', id: 'b1', label: 'feat/join' }],
      }),
    ).toEqual({ refs: ['feat/login', 'feat/join'] });
    expect(changedQaCaseInput(FORM, { ...FORM, refs: [] })).toEqual({
      refs: [],
    });
  });

  it('삭제된 기획 항목은 대상을 바꿀 때 보내지 않는다', () => {
    expect(
      changedQaCaseInput(FORM, { ...FORM, targets: [GONE, LOGIN] }),
    ).toEqual({
      targets: [{ documentId: LOGIN.documentId, itemKey: LOGIN.itemKey }],
    });
    expect(changedQaCaseInput(FORM, { ...FORM, targets: [] })).toEqual({
      targets: [],
    });
  });
});
