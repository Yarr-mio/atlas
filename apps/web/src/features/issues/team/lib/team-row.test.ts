import type { TeamStatusIssue } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { staleNotice, statusTone } from '@/features/issues/team/lib/team-row';

const NOW = new Date('2026-12-23T12:00:00.000Z');
const PERSON = { userId: '0193a000-0000-7000-8000-0000000000e1', name: '준호' };

function issue(patch: Partial<TeamStatusIssue>): TeamStatusIssue {
  return {
    id: '0193a000-0000-7000-8000-000000000301',
    number: 19,
    key: 'ATLAS-19',
    title: 'SSE 무효화',
    status: 'in_progress',
    blocked: false,
    blockedReason: null,
    priority: 'medium',
    rank: 'a1',
    version: 1,
    parent: null,
    assignees: [PERSON],
    labels: [],
    claim: null,
    stale: false,
    lastUpdate: null,
    statusChangedAt: '2026-12-21T12:00:00.000Z',
    updatedAt: '2026-12-21T12:00:00.000Z',
    lastUpdateViaAgent: false,
    pullRequests: [],
    ...patch,
  };
}

describe('팀 현황 한 줄 표시(E03)', () => {
  it('멈추지 않았으면 경고가 없다', () => {
    expect(staleNotice(issue({}), NOW)).toBeNull();
  });

  it('점유한 적 없는 멈춘 이슈는 "멈춤"뿐이다', () => {
    expect(staleNotice(issue({ stale: true, claim: null }), NOW)).toBe('멈춤');
  });

  it('점유가 끝났는데 인계 기록이 없으면 점유 만료 · 인계 없음을 붙인다', () => {
    const claim = {
      user: PERSON,
      viaGrantId: null,
      expiresAt: '2026-12-22T00:00:00.000Z',
    };
    expect(staleNotice(issue({ stale: true, claim }), NOW)).toBe(
      '멈춤 · 점유 만료 · 인계 없음',
    );
    expect(
      staleNotice(
        issue({
          stale: true,
          claim,
          lastUpdate: {
            kind: 'handoff',
            summary: '넘김',
            createdAt: '2026-12-21T12:00:00.000Z',
            actor: PERSON,
          },
        }),
        NOW,
      ),
    ).toBe('멈춤 · 점유 만료');
  });

  it('리뷰 중은 리뷰 색, 진행 중은 정보 색', () => {
    expect(statusTone('in_review')).toBe('review');
    expect(statusTone('in_progress')).toBe('info');
  });
});
