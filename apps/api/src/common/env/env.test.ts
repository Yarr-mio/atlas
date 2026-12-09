import { describe, expect, it } from 'vitest';
import { parseEnv } from '@/common/env/env.ts';

const DATABASE_URL = 'postgresql://polaris:polaris@localhost:5432/polaris';

describe('parseEnv', () => {
  it('기본값을 채운다', () => {
    expect(parseEnv({ DATABASE_URL })).toEqual({
      PORT: 3000,
      LOG_LEVEL: 'info',
      DATABASE_URL,
    });
  });

  it('PORT 문자열을 숫자로 바꾼다', () => {
    expect(parseEnv({ DATABASE_URL, PORT: '4000' }).PORT).toBe(4000);
  });

  it('DATABASE_URL이 없거나 postgres 주소가 아니면 시작을 막는다', () => {
    expect(() => parseEnv({})).toThrow(/DATABASE_URL/);
    expect(() => parseEnv({ DATABASE_URL: 'mysql://x' })).toThrow(
      /DATABASE_URL/,
    );
  });
});
