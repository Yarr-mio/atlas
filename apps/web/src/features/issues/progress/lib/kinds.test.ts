import { describe, expect, it } from 'vitest';
import {
  canSubmitHandoff,
  EMPTY_HANDOFF,
  handoffInput,
} from '@/features/issues/progress/lib/kinds';

describe('인계 창 값', () => {
  it('다음 할 일이 있어야 보낼 수 있다', () => {
    expect(canSubmitHandoff(EMPTY_HANDOFF)).toBe(false);
    expect(canSubmitHandoff({ ...EMPTY_HANDOFF, next: '  ' })).toBe(false);
    expect(canSubmitHandoff({ ...EMPTY_HANDOFF, next: '리플레이' })).toBe(true);
  });

  it('비운 칸은 빼고, 담당을 고르면 그 사람으로 바꾼다', () => {
    expect(handoffInput({ ...EMPTY_HANDOFF, next: ' 리플레이 ' })).toEqual({
      kind: 'handoff',
      next: '리플레이',
      blockers: null,
      commitSha: null,
      links: [],
    });
    const assigneeId = crypto.randomUUID();
    const docId = crypto.randomUUID();
    expect(
      handoffInput({
        next: 'x',
        caution: 'iOS 주의',
        commitSha: 'a1b2c3d',
        docIds: [docId],
        assigneeId,
      }),
    ).toMatchObject({
      blockers: 'iOS 주의',
      commitSha: 'a1b2c3d',
      links: [docId],
      assigneeIds: [assigneeId],
    });
  });
});
