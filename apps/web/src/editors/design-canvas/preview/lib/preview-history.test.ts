import { describe, expect, it } from 'vitest';
import {
  followClick,
  goBack,
  liveHistory,
} from '@/editors/design-canvas/preview/lib/preview-history';

const NONE = { action: 'none' } as const;
const BACK = { action: 'back' } as const;
const to = (target: string) => ({ action: 'navigate', target }) as const;

describe('미리보기 이동 기록 (PV-2 · 3)', () => {
  it('이동은 쌓고 뒤로는 앞 화면으로, 동작 없음은 그대로', () => {
    const moved = followClick(followClick(['a'], to('b')), to('c'));
    expect(moved).toEqual(['a', 'b', 'c']);
    expect(followClick(moved, BACK)).toEqual(['a', 'b']);
    expect(followClick(moved, NONE)).toBe(moved);
  });

  it('처음 화면에서 뒤로는 그대로', () => {
    const start = ['a'];
    expect(goBack(start)).toBe(start);
    expect(followClick(start, BACK)).toBe(start);
  });

  it('지운 화면은 건너뛰고, 다 지워지면 시작 화면부터', () => {
    const frames = new Set(['a', 'c']);
    expect(liveHistory(['a', 'b', 'c'], frames, 'a')).toEqual(['a', 'c']);
    expect(liveHistory(['b'], frames, 'a')).toEqual(['a']);
    expect(liveHistory([], frames, 'c')).toEqual(['c']);
    expect(liveHistory(['b'], new Set(), null)).toEqual([]);
  });
});
