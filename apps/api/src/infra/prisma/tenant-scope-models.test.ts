import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { scopeArgs } from '@/infra/prisma/tenant-scope.ts';

const WS = 'ws-a';
const SCHEMA = readFileSync(
  new URL('../../../prisma/schema.prisma', import.meta.url),
  'utf8',
);

/** schema.prisma에서 팀 칸(workspaceId)이 있는 모델 이름 */
function modelsWithWorkspace(schema: string): string[] {
  return [...schema.matchAll(/^model (\w+) \{(.*?)^\}/gms)]
    .filter(([, , body = '']) => /^\s+workspaceId\s/m.test(body))
    .map(([, name = '']) => name);
}

describe('팀 분리 목록과 스키마', () => {
  it('팀 칸이 있는 테이블은 모두 조회에 workspaceId가 붙는다', () => {
    const models = modelsWithWorkspace(SCHEMA);
    expect(models).toContain('Project');
    const unscoped = models.filter((model) => {
      const { where } = scopeArgs<{ where?: { workspaceId?: string } }>(
        model,
        'findMany',
        {},
        WS,
      );
      return where?.workspaceId !== WS;
    });
    expect(unscoped).toEqual([]);
  });
});
