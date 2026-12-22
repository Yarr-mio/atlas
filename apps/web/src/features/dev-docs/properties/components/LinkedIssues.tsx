import { Link } from '@tanstack/react-router';
import { useLinkedIssues } from '@/features/dev-docs/properties/hooks/use-dev-doc-properties';

const NONE = '없음';

export interface LinkedIssuesProps {
  ws: string;
  projectKey: string;
  devDocId: string;
}

/** 연결 묶음 `이슈` 줄(D01 · I-9): 이 문서나 이 문서의 브랜치 폴더를 이은 이슈 키. 누르면 그 이슈 */
export function LinkedIssues(target: LinkedIssuesProps) {
  const items = useLinkedIssues(target).data?.items ?? [];
  if (items.length === 0) {
    return <span className="text-text-tertiary">{NONE}</span>;
  }
  return (
    <ul aria-label="이은 이슈" className="flex flex-wrap gap-x-2 gap-y-1">
      {items.map((issue) => (
        <li key={issue.number}>
          <Link
            to="/w/$ws/p/$projectKey/issues/$issueKey"
            params={{
              ws: target.ws,
              projectKey: target.projectKey,
              issueKey: issue.key,
            }}
            title={issue.title}
            className="text-text-accent hover:underline"
          >
            {issue.key}
          </Link>
        </li>
      ))}
    </ul>
  );
}
