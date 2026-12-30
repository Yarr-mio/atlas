import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  toQaBugPatch,
  TriageQaBugToolInput,
  UpdateQaBugReportDraftInput,
  UpdateQaBugReportInput,
} from '@/mcp/core/qa-bug-write-schemas.ts';

const TARGET = { projectKey: 'ATLAS', bugKey: 'BUG-1' };
const passes = (
  schema: { safeParse: (value: unknown) => { success: boolean } },
  value: object,
) => schema.safeParse({ ...TARGET, ...value }).success;

describe('버그 리포트 수정 도구 입력', () => {
  it('바꿀 값이 없으면 거절한다', () => {
    expect(passes(UpdateQaBugReportInput, { kind: 'bug' })).toBe(false);
    expect(passes(UpdateQaBugReportDraftInput, { kind: 'bug' })).toBe(false);
    expect(passes(TriageQaBugToolInput, {})).toBe(false);
    expect(passes(TriageQaBugToolInput, { ownerPart: null })).toBe(true);
  });

  it('다른 종류의 칸과 모르는 칸을 거절한다', () => {
    const wrong = { kind: 'bug', currentUi: '지금 화면' };
    expect(passes(UpdateQaBugReportInput, wrong)).toBe(false);
    expect(passes(UpdateQaBugReportDraftInput, wrong)).toBe(false);
    for (const extra of [{ via: '사람' }, { status: 'done' }]) {
      expect(
        passes(UpdateQaBugReportInput, {
          kind: 'bug',
          title: '제목',
          ...extra,
        }),
      ).toBe(false);
    }
  });

  it('QA 건 연결은 초안에서만 바꾼다', () => {
    const value = { kind: 'bug', qaCaseId: randomUUID() };
    expect(passes(UpdateQaBugReportDraftInput, value)).toBe(true);
    expect(passes(UpdateQaBugReportInput, value)).toBe(false);
  });

  it('대상과 다른 종류의 빈 칸을 빼고 수정 값만 남긴다', () => {
    const input = UpdateQaBugReportDraftInput.parse({
      ...TARGET,
      kind: 'bug',
      title: '제목',
      currentUi: null,
    });
    expect(toQaBugPatch(input)).toEqual({ kind: 'bug', title: '제목' });
  });
});
