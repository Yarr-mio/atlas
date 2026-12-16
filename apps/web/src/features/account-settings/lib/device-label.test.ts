import { describe, expect, it } from 'vitest';
import { describeDevice } from '@/features/account-settings/lib/device-label';

describe('describeDevice', () => {
  it('브라우저 · 운영체제를 고른다', () => {
    expect(
      describeDevice(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
      ),
    ).toBe('Chrome · Windows');
    expect(
      describeDevice(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
      ),
    ).toBe('Safari · macOS');
    expect(
      describeDevice('Mozilla/5.0 (Windows NT 10.0) Chrome/131.0 Edg/131.0'),
    ).toBe('Edge · Windows');
  });

  it('없거나 모르면 알 수 없는 기기', () => {
    expect(describeDevice(null)).toBe('알 수 없는 기기');
    expect(describeDevice('curl/8.0')).toBe('알 수 없는 기기');
  });
});
