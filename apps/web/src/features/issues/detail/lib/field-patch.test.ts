import type { IssueDetail } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  assigneeChange,
  labelChange,
} from '@/features/issues/detail/lib/field-patch';

const X = '0193a000-0000-7000-8000-0000000000a1';
const Y = '0193a000-0000-7000-8000-0000000000a2';

function issueWith(assignees: string[], labels: string[]): IssueDetail {
  return {
    assignees: assignees.map((userId) => ({ userId, name: userId })),
    labels: labels.map((id) => ({ id, name: id, color: 'neutral' })),
  } as unknown as IssueDetail;
}

describe('속성 목록 칸 바꾸기(더하기 · 빼기를 지금 값에 적용)', () => {
  it('남이 X를 더한 지금 값에 내가 Y를 더하면 둘 다 남는다', () => {
    const current = issueWith([X], [X]);
    expect(assigneeChange(Y, true)(current)).toEqual({ assigneeIds: [X, Y] });
    expect(labelChange(Y, true)(current)).toEqual({ labelIds: [X, Y] });
  });

  it('빼기는 그 하나만 빼고, 이미 있는 것을 더하면 그대로다', () => {
    const current = issueWith([X, Y], [X]);
    expect(assigneeChange(X, false)(current)).toEqual({ assigneeIds: [Y] });
    expect(labelChange(X, true)(current)).toEqual({ labelIds: [X] });
  });
});
