import { describe, expect, it } from 'vitest';
import { resolveShellScope } from '@/features/app-shell/shell-scope';
import type { ShellWorkspace } from '@/features/app-shell/shell-data';

const POLARIS: ShellWorkspace = {
  slug: 'polaris',
  name: 'Polaris 팀',
  role: 'owner',
};
const SIDE: ShellWorkspace = { slug: 'side', name: 'Side 팀', role: 'member' };
const TEAMS = [POLARIS, SIDE];
const ATLAS = { ws: 'polaris', projectKey: 'ATLAS' };

describe('resolveShellScope', () => {
  it('주소의 프로젝트가 먼저다', () => {
    const route = { ws: 'side', project: { ws: 'side', projectKey: 'TOY' } };
    expect(resolveShellScope(route, ATLAS, TEAMS)).toEqual({
      ws: 'side',
      workspace: SIDE,
      project: { ws: 'side', projectKey: 'TOY' },
    });
  });

  it('주소에 팀만 있으면 같은 팀의 직전 프로젝트를 보인다', () => {
    const route = { ws: 'polaris', project: undefined };
    expect(resolveShellScope(route, ATLAS, TEAMS).project).toEqual(ATLAS);
  });

  it('다른 팀의 직전 프로젝트는 보이지 않는다', () => {
    const route = { ws: 'side', project: undefined };
    expect(resolveShellScope(route, ATLAS, TEAMS)).toEqual({
      ws: 'side',
      workspace: SIDE,
      project: undefined,
    });
  });

  it('주소에 팀이 없으면 직전 프로젝트의 팀, 그것도 없으면 첫 팀', () => {
    const none = { ws: undefined, project: undefined };
    expect(resolveShellScope(none, ATLAS, [SIDE, POLARIS]).ws).toBe('polaris');
    expect(resolveShellScope(none, undefined, [SIDE, POLARIS])).toEqual({
      ws: 'side',
      workspace: SIDE,
      project: undefined,
    });
    expect(resolveShellScope(none, undefined, [])).toEqual({
      ws: undefined,
      workspace: undefined,
      project: undefined,
    });
  });
});
