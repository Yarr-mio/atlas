interface ClockRange {
  readonly clock: number;
  readonly len: number;
}

/** 겹치지 않는 clock 범위 모음. 항목이 수천 개여도 빨리 찾는다 */
export class ClockRanges {
  private ranges: { clock: number; len: number }[] = [];

  /** 이미 담은 것보다 뒤의 clock만 더한다(내 clock은 늘 커진다) */
  append(added: readonly ClockRange[]): void {
    for (const { clock, len } of added.toSorted((a, b) => a.clock - b.clock)) {
      const last = this.ranges.at(-1);
      if (last && last.clock + last.len === clock) {
        last.len += len;
      } else {
        this.ranges.push({ clock, len });
      }
    }
  }

  overlaps({ clock, len }: ClockRange): boolean {
    let low = 0;
    let high = this.ranges.length;
    while (low < high) {
      const middle = (low + high) >>> 1;
      const range = this.ranges[middle];
      if (range && range.clock + range.len <= clock) {
        low = middle + 1;
      } else {
        high = middle;
      }
    }
    const found = this.ranges[low];
    return found !== undefined && found.clock < clock + len;
  }

  clear(): void {
    this.ranges = [];
  }
}
