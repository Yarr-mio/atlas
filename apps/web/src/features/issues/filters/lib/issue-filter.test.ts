import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ISSUE_FILTER,
  filterConditionCount,
  filterOf,
  issueQuery,
  issueSearchOf,
  parseIssueSearch,
  sortOf,
} from '@/features/issues/filters/lib/issue-filter';

const LABEL = '00000000-0000-4000-8000-000000000001';

describe('이슈 필터 · 주소(G06)', () => {
  it('주소의 검색 값을 필터로 읽고 모르는 값은 버린다', () => {
    const search = parseIssueSearch({
      assignee: 'me',
      status: ['todo', 'wip', 'in_progress'],
      label: LABEL,
      blocked: '1',
      stale: 'no',
      sort: 'priority',
      extra: 'x',
    });
    expect(filterOf(search)).toEqual({
      ...DEFAULT_ISSUE_FILTER,
      mine: true,
      statuses: ['todo', 'in_progress'],
      labelIds: [LABEL],
      blockedOnly: true,
    });
    expect(sortOf(search)).toBe('priority');
  });

  it('필터 → 주소는 기본값을 빼고, 다시 읽으면 같다', () => {
    const filter = {
      ...DEFAULT_ISSUE_FILTER,
      statuses: ['done' as const],
      branches: ['feat/21-chat-api'],
      staleOnly: true,
    };
    const search = issueSearchOf(filter);
    expect(search).toEqual({
      status: ['done'],
      branch: ['feat/21-chat-api'],
      stale: '1',
    });
    expect(filterOf(parseIssueSearch({ ...search }))).toEqual(filter);
    expect(issueSearchOf(DEFAULT_ISSUE_FILTER)).toEqual({});
  });

  it('조건 수는 담당을 빼고 센다', () => {
    expect(
      filterConditionCount({
        ...DEFAULT_ISSUE_FILTER,
        mine: true,
        statuses: ['todo', 'done'],
        blockedOnly: true,
      }),
    ).toBe(3);
  });

  it('서버 쿼리(IssueListQuery)는 여러 값을 쉼표로, 켜기는 true로', () => {
    expect(
      issueQuery(
        {
          ...DEFAULT_ISSUE_FILTER,
          mine: true,
          statuses: ['todo', 'done'],
          blockedOnly: true,
        },
        { sort: 'number' },
      ),
    ).toBe('assignee=me&status=todo%2Cdone&blocked=true&sort=number');
  });
});
