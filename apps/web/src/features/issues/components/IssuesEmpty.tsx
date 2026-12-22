import {
  DEFAULT_ISSUE_FILTER,
  type IssueFilter,
} from '@/features/issues/filters/lib/issue-filter';

const NO_ISSUES = '아직 이슈가 없습니다. 새 이슈를 만들어 보세요.';
const NO_MATCH = '조건에 맞는 이슈가 없습니다.';

/** 비어 있을 때 안내: 필터가 걸려 있으면 "조건에 맞는 이슈 없음" */
export function IssuesEmpty({ filter }: { filter: IssueFilter }) {
  const filtered =
    JSON.stringify(filter) !== JSON.stringify(DEFAULT_ISSUE_FILTER);
  return (
    <p className="px-8 py-16 text-center text-body-sm text-text-tertiary">
      {filtered ? NO_MATCH : NO_ISSUES}
    </p>
  );
}
