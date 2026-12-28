import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { USED_GRANT_IDS } from '@/infra/prisma/expired-grants.ts';

const SCHEMA = readFileSync(
  new URL('../../../prisma/schema.prisma', import.meta.url),
  'utf8',
);
const MODEL = /^model \w+ \{$[\s\S]*?^\}$/gm;

/** 스키마에서 토큰 id를 남기는 칸(…grant_id)을 모두 찾는다 */
function grantIdColumns(): string[] {
  return [...SCHEMA.matchAll(MODEL)].flatMap(([model]) => {
    const table = /@@map\("(\w+)"\)/.exec(model)?.[1] ?? '';
    return [...model.matchAll(/ @map\("(\w*grant_id)"\)/g)].map(
      ([, column]) => `${column} FROM ${table}`,
    );
  });
}

describe('USED_GRANT_IDS', () => {
  it('토큰 id를 남기는 칸을 빠짐없이 확인한다', () => {
    const used = [
      ...USED_GRANT_IDS.sql.matchAll(/SELECT (\w+)(?: AS id)? FROM (\w+)/g),
    ].map(([, column, table]) => `${column} FROM ${table}`);

    expect(used.length).toBeGreaterThan(0);
    expect(used.sort()).toEqual(grantIdColumns().sort());
  });
});
