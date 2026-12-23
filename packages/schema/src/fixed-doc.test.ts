import { describe, expect, it } from 'vitest';
import { EnvironmentItem, EnvVarCells } from './environment.ts';
import { FIXED_DOC_CONTENT } from './fixed-doc-content.ts';
import { looksLikeSecret } from './secret-value.ts';

const VAR = { pos: 'a0', type: 'env_var', name: 'DATABASE_URL' };

describe('환경 변수 값은 저장하지 않는다(공통 문서 설계 4절 · AC-CM-07)', () => {
  it.each([
    ['sk', 'live', 'a1b2c3'].join('_'),
    ['ghp', '16C7e42F292c6912E7710c838347Ae178B4a'].join('_'),
    'AKIAIOSFODNN7EXAMPLE',
    ['xoxb', '123456789012', 'abcdefghijkl'].join('-'),
    'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abc',
    'postgres://atlas:hunter42@db.internal:5432/atlas',
    '9f86d081884c7d659a2feaa0c55ad015',
    '3b241101-e2bb-4255-8caf-4136c566a962',
    'dGhpc2lzYXJhbmRvbTEyMzQ1Njc4OTA=',
  ])('비밀처럼 보이는 값: %s', (value) => {
    expect(looksLikeSecret(value)).toBe(true);
  });

  it.each([
    '',
    'https://api.example.com/v1/saved-postings',
    'postgres://user:password@localhost:5432/atlas',
    'postgres://atlas:<비밀번호>@localhost:5432/atlas',
    'ap-northeast-2',
    'my-bucket-name-production-2024',
    '3000',
    'true',
    '00000000-0000-0000-0000-000000000000',
    '/usr/local/share/atlas/config2.json',
  ])('예시로 쓸 수 있는 값: %s', (value) => {
    expect(looksLikeSecret(value)).toBe(false);
  });

  it('비밀 변수는 예시가 있으면 거부한다', () => {
    expect(EnvironmentItem.safeParse({ ...VAR, secret: true }).success).toBe(
      true,
    );
    const result = EnvironmentItem.safeParse({
      ...VAR,
      secret: true,
      example: 'local',
    });
    expect(result.error?.issues[0]?.path).toEqual(['example']);
  });

  it('값 칸을 몰래 더한 항목은 저장 검증에서 거부한다', () => {
    expect(EnvVarCells.shape).not.toHaveProperty('value');
    const content = {
      meta: { schemaVersion: 1 },
      items: { [crypto.randomUUID()]: { ...VAR, value: 'x' } },
      links: {},
    };
    expect(FIXED_DOC_CONTENT.environment.safeParse(content).success).toBe(
      false,
    );
  });
});

describe('빈 고정 문서', () => {
  it.each(Object.entries(FIXED_DOC_CONTENT))('%s가 검증을 통과한다', (_, s) => {
    const empty = { meta: { schemaVersion: 1 }, items: {}, links: {} };
    expect(s.safeParse(empty).success).toBe(true);
  });
});
