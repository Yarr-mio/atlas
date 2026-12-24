import { describe, expect, it } from 'vitest';
import { parseSettingsSearch } from '@/features/account-settings/lib/settings-search';

describe('parseSettingsSearch', () => {
  it('탭과 연결 오류를 읽는다', () => {
    expect(
      parseSettingsSearch({ tab: 'login', error: 'identity_taken' }),
    ).toEqual({ tab: 'login', error: 'identity_taken' });
    expect(parseSettingsSearch({ tab: 'apps' })).toEqual({ tab: 'apps' });
    expect(parseSettingsSearch({ tab: 'pat' })).toEqual({ tab: 'pat' });
  });

  it('모르는 탭 · 오류는 버리고 프로필로 연다', () => {
    expect(parseSettingsSearch({ tab: 'unknown', error: 'x' })).toEqual({
      tab: 'profile',
    });
  });
});
