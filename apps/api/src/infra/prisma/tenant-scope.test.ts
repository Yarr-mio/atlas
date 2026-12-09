import { describe, expect, it } from 'vitest';
import { scopeArgs } from '@/infra/prisma/tenant-scope.ts';

const WS = 'ws-a';

describe('scopeArgs', () => {
  it('전역 테이블 인자는 그대로 둔다', () => {
    const args = { where: { id: 'u1' } };
    expect(scopeArgs('User', 'findUnique', args, WS)).toBe(args);
  });

  it('조회 where에 workspaceId를 넣는다', () => {
    expect(scopeArgs('Project', 'findMany', {}, WS)).toEqual({
      where: { workspaceId: WS },
    });
  });

  it('createMany의 모든 행에 workspaceId를 넣는다', () => {
    const args = { data: [{ key: 'A' }, { key: 'B' }] };
    expect(scopeArgs('Project', 'createMany', args, WS)).toEqual({
      data: [
        { key: 'A', workspaceId: WS },
        { key: 'B', workspaceId: WS },
      ],
    });
  });

  it('upsert는 where · create · update를 모두 다룬다', () => {
    const args = { where: { id: 'p1' }, create: { key: 'A' }, update: {} };
    expect(scopeArgs('Project', 'upsert', args, WS)).toEqual({
      where: { id: 'p1', workspaceId: WS },
      create: { key: 'A', workspaceId: WS },
      update: {},
    });
  });

  it('where의 workspaceId가 필터 객체여도 거부한다', () => {
    const args = { where: { workspaceId: { in: [WS, 'ws-b'] } } };
    expect(() => scopeArgs('Project', 'findMany', args, WS)).toThrow(
      /다른 워크스페이스/,
    );
  });

  it('모르는 연산은 막는다', () => {
    expect(() => scopeArgs('Project', 'findRaw', {}, WS)).toThrow(
      /지원하지 않는 연산/,
    );
  });
});
