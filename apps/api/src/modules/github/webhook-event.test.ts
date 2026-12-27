import type { PullRequestState } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  endsInstallation,
  pullRequestMoment,
} from '@/modules/github/webhook-event.ts';

function moment(
  action: string,
  before: PullRequestState | null,
  current: PullRequestState,
) {
  return pullRequestMoment(action, { before, current, changed: true });
}

describe('pullRequestMoment', () => {
  it('열린 PR의 opened · reopened · ready_for_review는 열림이다', () => {
    expect(moment('opened', null, 'open')).toBe('opened');
    expect(moment('reopened', 'closed', 'open')).toBe('opened');
    expect(moment('ready_for_review', 'draft', 'open')).toBe('opened');
  });

  it('초안으로 연 PR은 아무 순간도 아니다', () => {
    expect(moment('opened', null, 'draft')).toBeNull();
    expect(moment('converted_to_draft', 'open', 'draft')).toBeNull();
  });

  it('머지는 closed 이벤트로 오고, 머지 없이 닫히면 아무 순간도 아니다', () => {
    expect(moment('closed', 'open', 'merged')).toBe('merged');
    expect(moment('closed', 'open', 'closed')).toBeNull();
  });

  it('머지된 뒤 늦게 온 opened는 지금 상태가 달라 아무 순간도 아니다', () => {
    expect(moment('opened', 'merged', 'merged')).toBeNull();
  });

  it('상태가 그대로인 이벤트(제목 수정 · 커밋 추가)는 이슈를 다시 밀지 않는다', () => {
    expect(moment('synchronize', 'open', 'open')).toBeNull();
    expect(moment('edited', 'merged', 'merged')).toBeNull();
    expect(moment('synchronize', null, 'open')).toBeNull();
  });

  it('앞 이벤트를 놓쳤어도 상태가 바뀐 것을 처음 본 이벤트가 순간이 된다', () => {
    expect(moment('synchronize', 'draft', 'open')).toBe('opened');
    expect(moment('edited', 'open', 'merged')).toBe('merged');
  });
});

describe('endsInstallation', () => {
  it('해제와 일시 중지만 연결을 끊는다', () => {
    expect(['deleted', 'suspend'].every(endsInstallation)).toBe(true);
    expect(['created', 'unsuspend'].some(endsInstallation)).toBe(false);
  });
});
