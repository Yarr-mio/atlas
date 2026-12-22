import { describe, expect, it } from 'vitest';
import { claimView, issueNote } from '@/features/issues/lib/summary';
import { fakeIssue, MINSEOK } from '@/features/issues/testing/fake-issues';

const NOW = new Date('2026-12-22T03:12:00.000Z');

describe('카드 · 목록 칸(E01 · E02)', () => {
  it('최근 기록: 막힘 사유 → 기록 요약 → 시각', () => {
    expect(
      issueNote(
        fakeIssue(1, 'todo', { blocked: true, blockedReason: '정책 미정' }),
        NOW,
      ),
    ).toBe('정책 미정');
    expect(
      issueNote(
        fakeIssue(2, 'in_review', {
          lastUpdate: {
            kind: 'progress',
            summary: 'PR #40',
            createdAt: '2026-12-22T03:00:00.000Z',
            actor: MINSEOK,
          },
        }),
        NOW,
      ),
    ).toBe('PR #40');
    expect(issueNote(fakeIssue(3, 'todo'), NOW)).toBe('12분 전');
  });

  it('점유: 만료 · 에이전트 · 사람', () => {
    const claim = {
      userId: MINSEOK.userId,
      name: '민석',
      viaGrantId: null,
      expiresAt: '2026-12-22T04:00:00.000Z',
    };
    expect(claimView(fakeIssue(1, 'todo'), NOW)).toEqual({ kind: 'none' });
    expect(claimView(fakeIssue(1, 'todo', { claim }), NOW)).toEqual({
      kind: 'person',
      name: '민석',
    });
    expect(
      claimView(
        fakeIssue(1, 'todo', {
          claim: { ...claim, viaGrantId: crypto.randomUUID() },
        }),
        NOW,
      ).kind,
    ).toBe('agent');
    expect(
      claimView(
        fakeIssue(1, 'todo', {
          claim: { ...claim, expiresAt: '2026-12-22T03:00:00.000Z' },
        }),
        NOW,
      ),
    ).toEqual({ kind: 'expired' });
  });
});
