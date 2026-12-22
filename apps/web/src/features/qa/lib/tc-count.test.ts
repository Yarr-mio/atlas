import { defaultQaTcContent } from '@polaris/doc-model';
import { describe, expect, it } from 'vitest';
import { tcCountOf } from '@/features/qa/lib/tc-count';

describe('tcCountOf', () => {
  it('모든 시트 행을 더한다', () => {
    const content = defaultQaTcContent();
    const extra = defaultQaTcContent().sheets[0];
    if (!extra) {
      throw new Error('기본 시트가 없다');
    }
    expect(tcCountOf(content)).toBe(content.sheets[0]?.rows.length);
    expect(
      tcCountOf({
        sheets: [...content.sheets, extra],
      }),
    ).toBe((content.sheets[0]?.rows.length ?? 0) + extra.rows.length);
  });
});
