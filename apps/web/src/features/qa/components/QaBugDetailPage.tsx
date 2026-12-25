import type { QaBugDetail } from '@polaris/schema';
import { QaBugDetailBody } from '@/features/qa/components/QaBugDetailBody';
import { QaBugDetailPanel } from '@/features/qa/components/QaBugDetailPanel';
import { QaBugFixDialog } from '@/features/qa/components/QaBugFixDialog';
import { QaBugNeedsReproDialog } from '@/features/qa/components/QaBugNeedsReproDialog';
import { useQaBugActions } from '@/features/qa/hooks/use-qa-bug-actions';
import { useQaBugBySeq } from '@/features/qa/hooks/use-qa-bug-detail';
import { useProject } from '@/features/project';
import { UnviewableDocument } from '@/features/unviewable-document';
import { ApiError, errorMessage, HttpStatus } from '@/shared/api-client';
import { meQuery } from '@/shared/query/me-query';
import { useQuery } from '@tanstack/react-query';
import { Skeleton } from '@/ui';

const LOAD_FAILED = '버그 리포트를 불러오지 못했습니다.';

export interface QaBugDetailPageProps {
  ws: string;
  projectKey: string;
  seq: number;
}

function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === HttpStatus.NotFound;
}

export function QaBugDetailPage({ ws, projectKey, seq }: QaBugDetailPageProps) {
  const project = useProject(ws, projectKey);
  const detail = useQaBugBySeq(ws, projectKey, project.data?.id, seq);
  if (isNotFound(project.error) || isNotFound(detail.error)) {
    return <UnviewableDocument />;
  }
  // 이미 읽은 리포트가 있으면 다시 읽기에 실패해도 화면을 둔다. 바꾸면 작성 중인 창이 닫혀 입력이 사라진다
  if (detail.error && !detail.data) {
    return (
      <p role="alert" className="px-8 py-6 text-body-sm text-text-danger">
        {errorMessage(detail.error, LOAD_FAILED)}
      </p>
    );
  }
  if (!detail.data || !project.data) {
    return (
      <div className="px-8 py-6">
        <Skeleton className="h-8 w-80 rounded-card" />
      </div>
    );
  }
  return (
    <DetailReady
      ws={ws}
      projectKey={projectKey}
      projectId={project.data.id}
      item={detail.data}
      refetch={() => void detail.refetch()}
    />
  );
}

function DetailReady({
  ws,
  projectKey,
  projectId,
  item,
  refetch,
}: {
  ws: string;
  projectKey: string;
  projectId: string;
  item: QaBugDetail;
  refetch: () => void;
}) {
  const me = useQuery(meQuery);
  const actions = useQaBugActions({
    ws,
    projectKey,
    projectId,
    item,
    refetch,
  });
  if (!me.data) {
    return null;
  }
  return (
    <div className="flex h-full min-h-0 bg-surface">
      <QaBugDetailBody
        item={item}
        ws={ws}
        projectKey={projectKey}
        projectId={projectId}
      />
      <ReadyPanel
        ws={ws}
        projectKey={projectKey}
        projectId={projectId}
        item={item}
        userId={me.data.id}
        actions={actions}
      />
      <ReadyDialogs
        ws={ws}
        projectKey={projectKey}
        item={item}
        actions={actions}
      />
    </div>
  );
}

function ReadyPanel({
  ws,
  projectKey,
  projectId,
  item,
  userId,
  actions,
}: {
  ws: string;
  projectKey: string;
  projectId: string;
  item: QaBugDetail;
  userId: string;
  actions: ReturnType<typeof useQaBugActions>;
}) {
  return (
    <QaBugDetailPanel
      item={item}
      ws={ws}
      projectKey={projectKey}
      projectId={projectId}
      userId={userId}
      pending={actions.pending}
      onComment={(body) =>
        actions.write.mutateAsync({ body }).then(
          () => true,
          (error: unknown) => {
            actions.onError(error);
            return false;
          },
        )
      }
      onAssign={(assigneeId) =>
        actions.assign.mutate({ assigneeId }, { onError: actions.onError })
      }
      onNeedsRepro={() => actions.setReproOpen(true)}
      onStartFix={() =>
        actions.start.mutate(undefined, { onError: actions.onError })
      }
      onFix={() => actions.setFixOpen(true)}
      onReverify={(input) =>
        actions.reverify.mutate(
          {
            result: input.result,
            environment: input.environment,
            memo: input.memo.trim() || null,
          },
          { onError: actions.onError },
        )
      }
    />
  );
}

function ReadyDialogs({
  ws,
  projectKey,
  item,
  actions,
}: {
  ws: string;
  projectKey: string;
  item: QaBugDetail;
  actions: ReturnType<typeof useQaBugActions>;
}) {
  return (
    <>
      <QaBugNeedsReproDialog
        key={`repro-${item.status}`}
        open={actions.reproOpen}
        pending={actions.needsPending}
        onClose={() => actions.setReproOpen(false)}
        onSubmit={(input) =>
          actions.needs.mutate(input, {
            onSuccess: () => actions.setReproOpen(false),
            onError: actions.onError,
          })
        }
      />
      <QaBugFixDialog
        key={`fix-${item.fixRound}`}
        item={item}
        open={actions.fixOpen}
        pending={actions.fixPending}
        ws={ws}
        projectKey={projectKey}
        onClose={() => actions.setFixOpen(false)}
        onSubmit={(input) =>
          actions.fix.mutate(input, {
            onSuccess: () => actions.setFixOpen(false),
            onError: actions.onError,
          })
        }
      />
    </>
  );
}
