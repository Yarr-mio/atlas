import { describe, expect, it } from 'vitest';
import {
  NO_ROUTE_SCOPE,
  ownRouteScope,
  resolveWorkspace,
} from '@/features/app-shell/lib/shell-scope';
import type { ShellWorkspace } from '@/features/app-shell/api/shell-data';

const POLARIS: ShellWorkspace = {
  slug: 'polaris',
  name: 'Polaris 팀',
  role: 'owner',
};
const SIDE: ShellWorkspace = { slug: 'side', name: 'Side 팀', role: 'member' };
const TEAMS = [POLARIS, SIDE];
const ATLAS = { ws: 'polaris', projectKey: 'ATLAS' };
const TOY = { ws: 'side', projectKey: 'TOY' };

describe('ownRouteScope', () => {
  it('내 팀 주소는 그대로 쓴다', () => {
    const route = { ws: 'side', project: TOY };
    expect(ownRouteScope(route, TEAMS)).toBe(route);
  });

  it('내 팀이 아닌 주소는 팀 · 프로젝트를 모두 뺀다', () => {
    const route = {
      ws: 'outside',
      project: { ws: 'outside', projectKey: 'OUT' },
    };
    expect(ownRouteScope(route, TEAMS)).toEqual(NO_ROUTE_SCOPE);
  });
});

describe('resolveWorkspace', () => {
  it('주소의 팀이 먼저다', () => {
    const route = { ws: 'side', project: undefined };
    expect(resolveWorkspace(route, [ATLAS], TEAMS)).toBe(SIDE);
  });

  it('주소에 팀이 없으면 가장 최근 프로젝트의 팀, 그것도 없으면 첫 팀', () => {
    expect(
      resolveWorkspace(NO_ROUTE_SCOPE, [ATLAS, TOY], [SIDE, POLARIS]),
    ).toBe(POLARIS);
    expect(resolveWorkspace(NO_ROUTE_SCOPE, [], [SIDE, POLARIS])).toBe(SIDE);
    expect(resolveWorkspace(NO_ROUTE_SCOPE, [], [])).toBeUndefined();
  });

  it('기억한 프로젝트의 팀에서 빠졌으면 그다음 기억 · 첫 팀으로', () => {
    const gone = { ws: 'left-team', projectKey: 'OLD' };
    expect(resolveWorkspace(NO_ROUTE_SCOPE, [gone, TOY], TEAMS)).toBe(SIDE);
    expect(resolveWorkspace(NO_ROUTE_SCOPE, [gone], TEAMS)).toBe(POLARIS);
  });
});
