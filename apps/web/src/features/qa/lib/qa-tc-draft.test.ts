import { describe, expect, it } from 'vitest';
import {
  applyRemoteValue,
  blurWrite,
  endComposition,
  initialDraft,
  startComposition,
} from './qa-tc-draft';

describe('TC 입력 임시값', () => {
  it('조합 중이 아니면 포커스 여부와 관계없이 원격 값을 반영한다', () => {
    expect(applyRemoteValue(initialDraft('처음'), '원격').value).toBe('원격');
  });

  it('조합 중에는 같은 셀의 원격 값으로 표시를 바꾸지 않는다', () => {
    const composing = startComposition(initialDraft('한'));
    expect(applyRemoteValue(composing, '원격').value).toBe('한');
  });

  it('조합 중 값을 바꾸지 않고 끝나면 쓰지 않고 원격 값을 표시한다', () => {
    const composing = startComposition(initialDraft('처음'));
    const ended = endComposition(composing, '처음', '원격');
    expect(ended.write).toBeNull();
    expect(ended.draft.value).toBe('원격');
  });

  it('조합 중 값을 바꾸고 끝나면 조합된 값을 쓴다', () => {
    const composing = startComposition(initialDraft(''));
    expect(endComposition(composing, '한글', '원격').write).toBe('한글');
  });

  it('값을 바꾸지 않은 blur는 쓰지 않는다', () => {
    expect(blurWrite('같음', '같음')).toBeNull();
    expect(blurWrite('바꿈', '같음')).toBe('바꿈');
  });
});
