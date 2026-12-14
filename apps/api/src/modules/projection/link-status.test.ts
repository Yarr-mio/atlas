import { describe, expect, it } from 'vitest';
import { linkStatus } from '@/modules/projection/link-status.ts';

describe('링크 재검토 판정 (S-3)', () => {
  const target = { contentHash: 'h1', deleted: false };

  it('확인값이 대상 해시와 같으면 ok, 다르면 재검토 필요', () => {
    expect(linkStatus({ acknowledgedHash: 'h1' }, target)).toBe('ok');
    expect(linkStatus({ acknowledgedHash: 'h0' }, target)).toBe('needs_review');
    expect(linkStatus({ acknowledgedHash: null }, target)).toBe('needs_review');
  });

  it('대상이 없거나 지워지면 끊김', () => {
    expect(linkStatus({ acknowledgedHash: 'h1' }, null)).toBe('broken');
    expect(
      linkStatus({ acknowledgedHash: 'h1' }, { ...target, deleted: true }),
    ).toBe('broken');
  });
});
