import { describe, expect, it } from 'vitest';
import { EnvironmentItem, EnvVarCells } from './environment.ts';
import { FIXED_DOC_CONTENT } from './fixed-doc-content.ts';

const VAR = { pos: 'a0', type: 'env_var', name: 'DATABASE_URL' };

describe('환경 변수(공통 문서 설계 4절 · AC-CM-07)', () => {
  it('비밀처럼 보이는 예시도, 비밀 변수에 남은 예시도 저장을 막지 않는다', () => {
    const example = ['sk', 'live', 'a1b2c3d4e5'].join('_');
    for (const secret of [false, true]) {
      const item = { ...VAR, secret, example };
      expect(EnvironmentItem.parse(item)).toMatchObject({ example });
    }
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
