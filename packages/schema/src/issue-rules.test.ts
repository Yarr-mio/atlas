import { describe, expect, it } from 'vitest';
import { IssueParam } from './issue.ts';
import { ISSUE_NUMBER_MAX, issueKey, parseIssueKey } from './issue-key.ts';
import {
  ISSUE_BOARD_HIDE_AFTER_MS,
  ISSUE_STALE_AFTER_MS,
  isClaimExpired,
  isHiddenOnBoard,
  isIssueStale,
} from './issue-rules.ts';

const NOW = new Date('2026-12-23T12:00:00.000Z');
const before = (ms: number) => new Date(NOW.getTime() - ms);
const after = (ms: number) => new Date(NOW.getTime() + ms);
const ONE_MS = 1;

describe('멈춤', () => {
  it('in_progress이고 24시간 기록이 없으면 멈춤', () => {
    expect(
      isIssueStale(
        { status: 'in_progress', lastActivityAt: before(ISSUE_STALE_AFTER_MS) },
        NOW,
      ),
    ).toBe(true);
    expect(
      isIssueStale(
        {
          status: 'in_progress',
          lastActivityAt: before(ISSUE_STALE_AFTER_MS - ONE_MS),
        },
        NOW,
      ),
    ).toBe(false);
  });

  it('in_progress가 아니면 오래돼도 멈춤이 아니다', () => {
    expect(
      isIssueStale(
        {
          status: 'in_review',
          lastActivityAt: before(ISSUE_STALE_AFTER_MS * 3),
        },
        NOW,
      ),
    ).toBe(false);
  });
});

describe('점유 만료', () => {
  it('점유가 끝났으면 만료, 남았거나 점유가 없으면 아님', () => {
    expect(isClaimExpired({ expiresAt: before(ONE_MS) }, NOW)).toBe(true);
    expect(isClaimExpired({ expiresAt: after(ONE_MS) }, NOW)).toBe(false);
    expect(isClaimExpired(null, NOW)).toBe(false);
  });
});

describe('보드 숨김', () => {
  it('done · canceled가 된 지 14일이면 숨긴다', () => {
    for (const status of ['done', 'canceled'] as const) {
      expect(
        isHiddenOnBoard(
          { status, statusChangedAt: before(ISSUE_BOARD_HIDE_AFTER_MS) },
          NOW,
        ),
      ).toBe(true);
      expect(
        isHiddenOnBoard(
          {
            status,
            statusChangedAt: before(ISSUE_BOARD_HIDE_AFTER_MS - ONE_MS),
          },
          NOW,
        ),
      ).toBe(false);
    }
  });

  it('열린 상태는 오래돼도 보인다', () => {
    expect(
      isHiddenOnBoard(
        {
          status: 'todo',
          statusChangedAt: before(ISSUE_BOARD_HIDE_AFTER_MS * 2),
        },
        NOW,
      ),
    ).toBe(false);
  });
});

describe('이슈 키', () => {
  it('ATLAS-21을 읽고 쓴다', () => {
    expect(parseIssueKey('ATLAS-21')).toEqual({
      projectKey: 'ATLAS',
      number: 21,
    });
    expect(issueKey('ATLAS', 21)).toBe('ATLAS-21');
  });

  it('형식이 틀리면 null', () => {
    for (const key of [
      'atlas-21',
      'ATLAS-0',
      'ATLAS-01',
      'ATLAS21',
      'A-1',
      'ATLAS-x',
    ]) {
      expect(parseIssueKey(key)).toBeNull();
    }
  });
});

describe('이슈 번호 상한(#301 · #307 리뷰 권함)', () => {
  it('Postgres int를 넘는 번호는 키 · 주소에서 거부한다', () => {
    expect(parseIssueKey(`ATLAS-${ISSUE_NUMBER_MAX}`)?.number).toBe(
      ISSUE_NUMBER_MAX,
    );
    expect(parseIssueKey('ATLAS-3000000000')).toBeNull();
    const param = { ws: 'polaris', projectKey: 'ATLAS' };
    expect(
      IssueParam.safeParse({ ...param, number: '3000000000' }).success,
    ).toBe(false);
    expect(IssueParam.safeParse({ ...param, number: '21' }).success).toBe(true);
  });
});
