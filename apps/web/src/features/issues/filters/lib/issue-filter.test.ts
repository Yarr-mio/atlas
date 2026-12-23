import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ISSUE_FILTER,
  filterConditionCount,
  filterOf,
  isMyIssues,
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
      assignees: ['me'],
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
      branchIds: [LABEL],
      staleOnly: true,
    };
    const search = issueSearchOf(filter);
    expect(search).toEqual({
      status: ['done'],
      branch: [LABEL],
      stale: '1',
    });
    expect(filterOf(parseIssueSearch({ ...search }))).toEqual(filter);
    expect(issueSearchOf(DEFAULT_ISSUE_FILTER)).toEqual({});
  });

  it('담당 여러 명은 주소에 목록으로, 한 명은 글자 하나로 남는다(옛 `assignee=me` 모양)', () => {
    const many = {
      ...DEFAULT_ISSUE_FILTER,
      assignees: ['me', LABEL, 'none'],
    };
    const search = issueSearchOf(many);
    expect(search).toEqual({ assignee: ['me', LABEL, 'none'] });
    expect(filterOf(parseIssueSearch({ ...search }))).toEqual(many);
    expect(issueSearchOf({ ...many, assignees: ['me'] })).toEqual({
      assignee: 'me',
    });
    expect(parseIssueSearch({ assignee: ['me', '준호', 'me', 7] })).toEqual({
      assignee: 'me',
    });
    expect(isMyIssues(filterOf({ assignee: 'me' }))).toBe(true);
    expect(isMyIssues(many)).toBe(false);
  });

  it('조건 수는 담당도 센다(G06)', () => {
    expect(
      filterConditionCount({
        ...DEFAULT_ISSUE_FILTER,
        assignees: ['me'],
        statuses: ['todo', 'done'],
        blockedOnly: true,
      }),
    ).toBe(4);
  });

  it('서버 쿼리(IssueListQuery)는 여러 값을 쉼표로, 켜기는 true로', () => {
    expect(
      issueQuery(
        {
          ...DEFAULT_ISSUE_FILTER,
          assignees: ['me', 'none'],
          statuses: ['todo', 'done'],
          blockedOnly: true,
        },
        { sort: 'number' },
      ),
    ).toBe('assignee=me%2Cnone&status=todo%2Cdone&blocked=true&sort=number');
  });
});
