import { describe, expect, it } from 'vitest';
import { ClockRanges } from '@/shared/undo/clock-ranges';

describe('ClockRanges', () => {
  it('더한 범위와 하나라도 겹치는지 본다', () => {
    const ranges = new ClockRanges();
    ranges.append([
      { clock: 8, len: 2 },
      { clock: 2, len: 3 },
    ]);
    ranges.append([{ clock: 20, len: 1 }]);
    const overlapping = [0, 2, 4, 5, 9, 10, 20, 21].filter((clock) =>
      ranges.overlaps({ clock, len: 1 }),
    );
    expect(overlapping).toEqual([2, 4, 9, 20]);
    expect(ranges.overlaps({ clock: 5, len: 4 })).toBe(true);
    ranges.clear();
    expect(ranges.overlaps({ clock: 2, len: 1 })).toBe(false);
  });
});
