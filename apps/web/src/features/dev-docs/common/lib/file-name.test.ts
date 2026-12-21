import { describe, expect, it } from 'vitest';
import { commonFileNamePreview } from '@/features/dev-docs/common/lib/file-name';

describe('commonFileNamePreview', () => {
  it('공통 폴더 아래 서울 날짜 · 제목 slug', () => {
    expect(
      commonFileNamePreview('주간 회의록', new Date('2026-12-21T16:00:00Z')),
    ).toBe('공통 / 2026-12-22-주간-회의록');
  });
});
