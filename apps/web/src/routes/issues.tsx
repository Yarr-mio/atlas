import { parseIssueKey } from '@polaris/schema';
import { createRoute, useNavigate } from '@tanstack/react-router';
import {
  filterOf,
  IssueBoardPage,
  issueBoardSearchLink,
  IssueDetailPage,
  IssueListPage,
  issueListSearchLink,
  IssueTeamPage,
  issueLink,
  issueSearchOf,
  NewIssueDialog,
  parseIssueBoardSearch,
  parseIssueDetailSearch,
  parseIssueListSearch,
  sortOf,
  withNewIssue,
} from '@/features/issues';
import { UnviewableDocument } from '@/features/unviewable-document';
import { projectRoute } from '@/routes/project';

const BOARD_TITLE = '보드';
const LIST_TITLE = '목록';
const MY_ISSUES_TITLE = '내 이슈';
const TEAM_TITLE = '팀 현황';

/** 이슈 화면(QA-6): 영역(area)이 없어 사이드바는 직전 영역 그대로다 */
export const issuesRoute = createRoute({
  getParentRoute: () => projectRoute,
  path: 'issues',
  staticData: { crumb: '이슈' },
});

function IssueBoardRoute() {
  const { ws, projectKey } = issueBoardRoute.useParams();
  const { new: openNew, ...search } = issueBoardRoute.useSearch();
  const navigate = useNavigate();
  const params = { ws, projectKey };
  return (
    <>
      <IssueBoardPage
        {...params}
        filter={filterOf(search)}
        onFilterChange={(next) =>
          void navigate(issueBoardSearchLink(params, issueSearchOf(next)))
        }
        onNewIssue={() =>
          void navigate(issueBoardSearchLink(params, withNewIssue(search)))
        }
      />
      <NewIssueDialog
        ws={ws}
        projectKey={projectKey}
        open={openNew !== undefined}
        onClose={() => void navigate(issueBoardSearchLink(params, search))}
        onCreated={(key) => void navigate(issueLink(params, key))}
      />
    </>
  );
}

/** 보드(E01): 필터는 주소 검색 값. `?new=1`이면 새 이슈 창(H01) */
export const issueBoardRoute = createRoute({
  getParentRoute: () => issuesRoute,
  path: '/',
  staticData: { crumb: BOARD_TITLE },
  validateSearch: parseIssueBoardSearch,
  component: IssueBoardRoute,
});

function IssueListRoute() {
  const { ws, projectKey } = issueListRoute.useParams();
  const { new: openNew, ...search } = issueListRoute.useSearch();
  const navigate = useNavigate();
  const params = { ws, projectKey };
  const [filter, sort] = [filterOf(search), sortOf(search)];
  return (
    <>
      <IssueListPage
        {...params}
        title={filter.mine ? MY_ISSUES_TITLE : LIST_TITLE}
        filter={filter}
        sort={sort}
        onFilterChange={(next) =>
          void navigate(issueListSearchLink(params, issueSearchOf(next, sort)))
        }
        onSortChange={(next) =>
          void navigate(
            issueListSearchLink(params, issueSearchOf(filter, next)),
          )
        }
        onNewIssue={() =>
          void navigate(issueListSearchLink(params, withNewIssue(search)))
        }
      />
      <NewIssueDialog
        ws={ws}
        projectKey={projectKey}
        open={openNew !== undefined}
        onClose={() => void navigate(issueListSearchLink(params, search))}
        onCreated={(key) => void navigate(issueLink(params, key))}
      />
    </>
  );
}

/** 목록(E02): 필터 · 정렬은 주소 검색 값. `?assignee=me`면 내 이슈, `?new=1`이면 새 이슈 창 */
export const issueListRoute = createRoute({
  getParentRoute: () => issuesRoute,
  path: 'list',
  staticData: { crumb: LIST_TITLE },
  validateSearch: parseIssueListSearch,
  component: IssueListRoute,
});

function IssueTeamRoute() {
  const { ws, projectKey } = issueTeamRoute.useParams();
  return <IssueTeamPage ws={ws} projectKey={projectKey} />;
}

/** 팀 현황(E03) */
export const issueTeamRoute = createRoute({
  getParentRoute: () => issuesRoute,
  path: 'team',
  staticData: { crumb: TEAM_TITLE },
  component: IssueTeamRoute,
});

function IssueDetailRoute() {
  const { ws, projectKey, issueKey } = issueDetailRoute.useParams();
  const { entry } = issueDetailRoute.useSearch();
  const parsed = parseIssueKey(issueKey);
  if (!parsed || parsed.projectKey !== projectKey) {
    return <UnviewableDocument />;
  }
  return (
    <IssueDetailPage
      ws={ws}
      projectKey={projectKey}
      number={parsed.number}
      entry={entry}
    />
  );
}

/** 이슈 하나 `issues/ATLAS-21`. 잘못된 키 · 없는 이슈는 볼 수 없음 안내 */
export const issueDetailRoute = createRoute({
  getParentRoute: () => issuesRoute,
  path: '$issueKey',
  validateSearch: parseIssueDetailSearch,
  component: IssueDetailRoute,
});
