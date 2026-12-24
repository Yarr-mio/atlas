import { afterEach, describe, expect, it, vi } from 'vitest';
import { ReadTooLongError } from '@/editors/erd/exchange/lib/issue-log';
import { parseDbml } from '@/editors/erd/exchange/lib/parse-dbml';
import { parsePrisma } from '@/editors/erd/exchange/lib/parse-prisma';

describe('읽기 시간 제한', () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ['DBML 컬럼', () => parseDbml('Table a {\n a int\n b int\n c int\n}')],
    ['DBML 인덱스', () => parseDbml('Table a { indexes {\n a\n b\n c\n} }')],
    ['DBML 관계', () => parseDbml('Ref {\n a.b > c.d\n a.b > c.e\n}')],
    ['Prisma 필드', () => parsePrisma('model A {\n a Int\n b Int\n c Int\n}')],
    ['Prisma 주석', () => parsePrisma('/// a\n/// b\n/// c\n/// d')],
  ])('%s 줄을 읽다가 10초를 넘기면 그만둔다', (_name, parse) => {
    expect(parse).not.toThrow();
    let now = 0;
    // 시계를 볼 때마다 4초가 지난다: 세 번째 줄에서 넘는다
    vi.spyOn(performance, 'now').mockImplementation(() => {
      now += 4000;
      return now;
    });
    expect(parse).toThrow(ReadTooLongError);
  });
});
