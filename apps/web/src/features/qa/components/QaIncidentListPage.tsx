import { Plus } from 'lucide-react';
import { useState } from 'react';
import { QaIncidentCreateDialog } from '@/features/qa/components/QaIncidentCreateDialog';
import { QaIncidentTable } from '@/features/qa/components/QaIncidentTable';
import { useCanCreateQa } from '@/features/qa/hooks/use-can-create-qa';
import { useQaIncidents } from '@/features/qa/hooks/use-qa-incidents';
import { useProject } from '@/features/project';
import { UnviewableDocument } from '@/features/unviewable-document';
import { ApiError, errorMessage, HttpStatus } from '@/shared/api-client';
import { Button, Skeleton } from '@/ui';

const EMPTY_LIST = '장애 리포트가 없습니다';
const LOAD_FAILED = '장애 리포트를 불러오지 못했습니다.';

export interface QaIncidentListPageProps {
  ws: string;
  projectKey: string;
}

function ListBody({
  ws,
  projectKey,
  list,
  error,
}: QaIncidentListPageProps & {
  list: ReturnType<typeof useQaIncidents>;
  error: unknown;
}) {
  if (error) {
    return (
      <p
        role="alert"
        className="py-16 text-center text-body-sm text-text-danger"
      >
        {errorMessage(error, LOAD_FAILED)}
      </p>
    );
  }
  if (!list.data) {
    return (
      <div
        aria-busy="true"
        aria-label="장애 리포트를 불러오는 중"
        className="flex flex-col gap-2"
      >
        <Skeleton className="h-13 w-full rounded-card" />
        <Skeleton className="h-13 w-full rounded-card" />
      </div>
    );
  }
  if (list.data.items.length === 0) {
    return (
      <p className="py-16 text-center text-body-sm text-text-tertiary">
        {EMPTY_LIST}
      </p>
    );
  }
  return (
    <QaIncidentTable items={list.data.items} ws={ws} projectKey={projectKey} />
  );
}

/** 장애 리포트 목록과 만들기 모달 */
export function QaIncidentListPage({
  ws,
  projectKey,
}: QaIncidentListPageProps) {
  const project = useProject(ws, projectKey);
  const list = useQaIncidents(ws, projectKey, project.data?.id);
  const canCreate = useCanCreateQa(ws);
  const [creating, setCreating] = useState(false);
  if (
    project.error instanceof ApiError &&
    project.error.status === HttpStatus.NotFound
  ) {
    return <UnviewableDocument />;
  }
  return (
    <div className="flex min-h-full flex-col bg-surface-subtle">
      <header className="flex flex-wrap items-center gap-3 border-b border-border-subtle bg-surface px-8 py-5">
        <h1 className="min-w-0 flex-1 text-h1 font-semibold text-text">
          장애 리포트
        </h1>
        {canCreate && (
          <Button
            size="sm"
            leadingIcon={<Plus aria-hidden />}
            onClick={() => setCreating(true)}
          >
            새 장애 리포트
          </Button>
        )}
      </header>
      <div className="px-8 py-5">
        <ListBody
          ws={ws}
          projectKey={projectKey}
          list={list}
          error={project.error ?? list.error}
        />
      </div>
      {creating && project.data && (
        <QaIncidentCreateDialog
          ws={ws}
          projectKey={projectKey}
          projectId={project.data.id}
          onClose={() => setCreating(false)}
        />
      )}
    </div>
  );
}
