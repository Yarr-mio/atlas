import { useIssue } from '@/features/issues/hooks/use-issues';
import { UnviewableDocument } from '@/features/unviewable-document';
import { Badge } from '@/ui';

export interface IssueDetailPageProps {
  ws: string;
  projectKey: string;
  number: number;
}

/** 이슈 상세 자리(W13-02가 채운다): 키 · 제목 · 상태. 없거나 휴지통 · 다른 팀이면 볼 수 없음 안내 */
export function IssueDetailPage({
  ws,
  projectKey,
  number,
}: IssueDetailPageProps) {
  const { data: issue, isError } = useIssue(ws, projectKey, number);
  if (isError) {
    return <UnviewableDocument />;
  }
  if (!issue) {
    return null;
  }
  return (
    <article className="flex min-h-full flex-col gap-2 bg-surface px-8 py-6">
      <p className="text-caption text-text-tertiary">{issue.key}</p>
      <h1 className="text-h1 font-semibold break-all text-text">
        {issue.title}
      </h1>
      <div>
        <Badge tone="info">{issue.status}</Badge>
      </div>
    </article>
  );
}
