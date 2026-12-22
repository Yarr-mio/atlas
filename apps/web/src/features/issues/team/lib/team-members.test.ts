import type { TeamStatus, TeamStatusIssue } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { shownTeam } from '@/features/issues/team/lib/team-members';
import {
  issueTeamSearchOf,
  parseIssueTeamSearch,
  TEAM_SORT,
  teamViewOf,
} from '@/features/issues/team/lib/team-search';

const id = (n: number) => `0193a000-0000-7000-8000-0000000000e${n}`;

function issueAt(createdAt: string | null): TeamStatusIssue {
  return {
    lastUpdate:
      createdAt === null
        ? null
        : { kind: 'progress', summary: '', createdAt, actor: null },
  } as TeamStatusIssue;
}

const TEAM: TeamStatus = {
  members: [
    { user: { userId: id(1), name: '가람' }, issues: [] },
    {
      user: { userId: id(2), name: '나리' },
      issues: [issueAt('2026-12-20T00:00:00.000Z'), issueAt(null)],
    },
    {
      user: { userId: id(3), name: '다솜' },
      issues: [
        issueAt('2026-12-19T00:00:00.000Z'),
        issueAt('2026-12-22T00:00:00.000Z'),
      ],
    },
  ],
  unassigned: [],
};

function names(assignees: string[], sort: 'recent' | 'name' = 'recent') {
  return shownTeam(TEAM, { assignees, sort }, id(1)).members.map(
    ({ user }) => user.name,
  );
}

describe('팀 현황 담당 · 정렬(E03)', () => {
  it('최근 기록 순은 기록 없는 사람이 뒤, 이름순은 서버 순서', () => {
    expect(names([])).toEqual(['다솜', '나리', '가람']);
    expect(names([], TEAM_SORT.name)).toEqual(['가람', '나리', '다솜']);
  });

  it('고른 사람만 보이고 "나"는 내 id로 읽는다. 나간 팀원 id는 아무도 고르지 않는다', () => {
    expect(names(['me', id(2)])).toEqual(['나리', '가람']);
    expect(names([id(9)])).toEqual([]);
  });

  it('담당 없음 카드는 이슈가 있거나 골랐을 때만 있다', () => {
    const view = (assignees: string[]) =>
      shownTeam(TEAM, { assignees, sort: 'recent' }, null).unassigned;
    expect(view([])).toBeNull();
    expect(view(['none'])).toEqual([]);
    expect(view([id(2)])).toBeNull();
  });

  it('주소는 기본값을 빼고 남기고, 모르는 값은 버린다', () => {
    expect(issueTeamSearchOf({ assignees: [], sort: 'recent' })).toEqual({});
    const search = issueTeamSearchOf({
      assignees: ['me', id(2)],
      sort: 'name',
    });
    expect(search).toEqual({ assignee: ['me', id(2)], sort: 'name' });
    expect(teamViewOf(parseIssueTeamSearch({ ...search }))).toEqual({
      assignees: ['me', id(2)],
      sort: 'name',
    });
    expect(parseIssueTeamSearch({ assignee: 'x', sort: 'updated' })).toEqual(
      {},
    );
  });
});
