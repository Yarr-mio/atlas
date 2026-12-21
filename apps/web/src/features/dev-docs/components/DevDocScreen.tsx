import { showsRepositorySplit } from '@polaris/schema';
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

/** 개발 문서 화면: 머리 + 본문 자리. DevDocPage가 지연 로딩한다 */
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
  return (
    <article className="flex min-h-full flex-col bg-surface">
      <DevDocHeader
        head={head}
        split={showsRepositorySplit(repositories?.items.length ?? 0)}
      />
      <div className="flex min-h-0 flex-1 max-lg:flex-col">
        <DevDocBody
          head={head}
          commentsHost={commentsHost}
          onRevealComments={revealComments}
        />
        <DevDocSidePanel
          panel={panel}
          commentsRef={setCommentsHost}
          ws={ws}
          projectKey={projectKey}
          devDocId={devDocId}
        />
      </div>
    </article>
  );
}
