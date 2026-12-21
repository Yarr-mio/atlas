import { isFixedDevDocKind, showsRepositorySplit } from '@polaris/schema';
import { FixedDocBody } from '@/features/dev-docs/common';
import { DevDocBody } from '@/features/dev-docs/components/DevDocBody';
import { DevDocHeader } from '@/features/dev-docs/components/DevDocHeader';
import {
  useDevDocHead,
  useRepositories,
} from '@/features/dev-docs/hooks/use-dev-docs';
import { DevDocSidePanel } from '@/features/dev-docs/components/DevDocSidePanel';
import { useSidePanel } from '@/features/dev-docs/hooks/use-side-panel';

export interface DevDocScreenProps {
  ws: string;
  projectKey: string;
  devDocId: string;
}

const LOAD_FAILED = '문서를 불러오지 못했습니다.';

/** 개발 문서 화면: 머리 + 본문(고정 문서는 전용 편집기 자리) + 오른쪽 패널(속성 · 댓글). DevDocPage가 지연 로딩한다 */
export function DevDocScreen({ ws, projectKey, devDocId }: DevDocScreenProps) {
  const { data: head, error } = useDevDocHead(ws, projectKey, devDocId);
  const { data: repositories } = useRepositories(ws, projectKey);
  const { panel, commentsHost, setCommentsHost, revealComments } =
    useSidePanel();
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
  /** 고정 문서(#272)는 본문 자리만 전용 편집기이고 머리 · 오른쪽 패널은 같다. 고정 문서 댓글은 W11-2라 `댓글` 탭이 없다 */
  const fixed = isFixedDevDocKind(head.kind);
  return (
    <article className="flex min-h-full flex-col bg-surface">
      <DevDocHeader
        head={head}
        split={showsRepositorySplit(repositories?.items.length ?? 0)}
      />
      <div className="flex min-h-0 flex-1 max-lg:flex-col">
        {fixed ? (
          <FixedDocBody head={head} />
        ) : (
          <DevDocBody
            head={head}
            commentsHost={commentsHost}
            onRevealComments={revealComments}
          />
        )}
        <DevDocSidePanel
          panel={panel}
          comments={!fixed}
          commentsRef={setCommentsHost}
          ws={ws}
          projectKey={projectKey}
          devDocId={devDocId}
        />
      </div>
    </article>
  );
}
