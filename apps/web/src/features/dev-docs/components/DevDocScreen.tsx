import { isFixedDevDocKind, showsRepositorySplit } from '@polaris/schema';
import { FixedDocBody } from '@/features/dev-docs/common';
import { DevDocBody } from '@/features/dev-docs/components/DevDocBody';
import { DevDocHeader } from '@/features/dev-docs/components/DevDocHeader';
import {
  useDevDocHead,
  useRepositories,
} from '@/features/dev-docs/hooks/use-dev-docs';
import { DevDocExportMenu } from '@/features/dev-docs/export';
import type { DevDocSearch } from '@/features/dev-docs/lib/doc-search';
import { DevDocSidePanel } from '@/features/dev-docs/panel';

export interface DevDocScreenProps {
  ws: string;
  projectKey: string;
  devDocId: string;
  /** 위키링크 `[[문서#제목]]`으로 열었을 때의 버전 · 제목 */
  search?: DevDocSearch;
}

const LOAD_FAILED = '문서를 불러오지 못했습니다.';

/** 개발 문서 화면: 머리 + 본문(고정 문서는 전용 편집기 자리) + 속성 패널. DevDocPage가 지연 로딩한다 */
export function DevDocScreen({
  ws,
  projectKey,
  devDocId,
  search,
}: DevDocScreenProps) {
  const { data: head, error } = useDevDocHead(ws, projectKey, devDocId);
  const { data: repositories } = useRepositories(ws, projectKey);
  if (error) {
    return (
      <p role="alert" className="p-8 text-body-sm text-text-danger">
        {LOAD_FAILED}
      </p>
    );
  }
  if (!head) {
    return null;
  }
  return (
    <article className="flex min-h-full flex-col bg-surface">
      <DevDocHeader
        head={head}
        split={showsRepositorySplit(repositories?.items.length ?? 0)}
        actions={
          isFixedDevDocKind(head.kind) ? null : (
            <DevDocExportMenu
              ws={ws}
              projectKey={projectKey}
              devDocId={devDocId}
              documents={head.documents}
            />
          )
        }
      />
      <div className="flex min-h-0 flex-1 max-lg:flex-col">
        {isFixedDevDocKind(head.kind) ? (
          <FixedDocBody head={head} />
        ) : (
          <DevDocBody
            ws={ws}
            projectKey={projectKey}
            head={head}
            search={search}
          />
        )}
        <DevDocSidePanel
          ws={ws}
          projectKey={projectKey}
          devDocId={devDocId}
          head={head}
        />
      </div>
    </article>
  );
}
