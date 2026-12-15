import { describe, expect, it } from 'vitest';
import {
  describeDevice,
  describeLastSeen,
} from '@/features/account-settings/lib/device-label';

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

describe('describeLastSeen', () => {
  const now = new Date('2026-12-10T12:00:00Z');
  it.each([
    ['2026-12-10T11:59:40Z', '지금'],
    ['2026-12-10T11:55:00Z', '5분 전'],
    ['2026-12-10T09:00:00Z', '3시간 전'],
    ['2026-12-07T12:00:00Z', '3일 전'],
  ])('%s → %s', (iso, label) => {
    expect(describeLastSeen(iso, now)).toBe(label);
  });
});
