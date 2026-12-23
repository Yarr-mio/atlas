import { CatchBoundary } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
import { useWikilinkReader } from '@/features/dev-docs';
import type { IssuesParams } from '@/features/issues/lib/links';

const MarkdownPreview = lazy(async () => ({
  default: (await import('@/editors/markdown')).MarkdownPreview,
}));

export interface IssueBodyPreviewProps {
  target: IssuesParams;
  body: string;
}

/**
 * 설명을 꾸며 보여 준다. 미리보기 묶음은 이슈를 열 때 불러오고, 그동안 원문을 같은 자리에 보인다.
 * 미리보기가 실패해도 원문으로 남겨, 이슈 화면과 고치기는 계속 쓸 수 있다
 */
export function IssueBodyPreview({ target, body }: IssueBodyPreviewProps) {
  const wikilinks = useWikilinkReader(target);
  const source = (
    <p className="text-body break-words whitespace-pre-wrap text-text">
      {body}
    </p>
  );
  return (
    <CatchBoundary getResetKey={() => body} errorComponent={() => source}>
      <Suspense fallback={source}>
        <MarkdownPreview text={body} wikilinks={wikilinks} />
      </Suspense>
    </CatchBoundary>
  );
}
