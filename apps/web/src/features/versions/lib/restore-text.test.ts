import { describe, expect, it } from 'vitest';
import {
  tagKeptText,
  versionNameRo,
} from '@/features/versions/lib/restore-text';

describe('복원 창 문구', () => {
  it('끝 숫자의 받침에 맞춰 "으로" · "로"를 붙인다', () => {
    expect(versionNameRo('1.0.0')).toBe('v1.0.0으로');
    expect(versionNameRo('1.0.3')).toBe('v1.0.3으로');
    expect(versionNameRo('1.0.2')).toBe('v1.0.2로');
    expect(versionNameRo('1.0.1')).toBe('v1.0.1로');
    expect(versionNameRo('2.0.0-beta.6')).toBe('v2.0.0-beta.6으로');
  });

  it('지금 현재 태그가 목록에 남는다고 알린다', () => {
    expect(tagKeptText('1.0.3')).toBe('v1.0.3 태그는 목록에 그대로 남음');
  });
});
