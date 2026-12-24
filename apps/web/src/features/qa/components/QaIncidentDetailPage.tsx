import type { QaIncidentDetail } from '@polaris/schema';
import { QaIncidentDocument } from '@/features/qa/components/QaIncidentDocument';
import { QaIncidentHeader } from '@/features/qa/components/QaIncidentHeader';
import { useIncidentExport } from '@/features/qa/hooks/use-incident-export';
import { useQaIncidentBySeq } from '@/features/qa/hooks/use-qa-incidents';
import { parseQaIncidentKey } from '@/features/qa/lib/incident-key';
import { useProject } from '@/features/project';
import { UnviewableDocument } from '@/features/unviewable-document';
import { ApiError, errorMessage, HttpStatus } from '@/shared/api-client';
import { ExportNotice } from '@/shared/export';
import { Skeleton } from '@/ui';

const INVALID_KEY = 'INC 번호 형식이 올바르지 않습니다';
const LOAD_FAILED = '장애 리포트를 불러오지 못했습니다.';

export interface QaIncidentDetailPageProps {
  ws: string;
  projectKey: string;
  /** 주소의 INC 번호 */
  incidentKey: string;
}

/** 장애 리포트 문서 조회 화면 */
export function QaIncidentDetailPage({
  ws,
  projectKey,
  incidentKey,
}: QaIncidentDetailPageProps) {
  const seq = parseQaIncidentKey(incidentKey);
  if (seq === null) {
    return (
      <p className="px-8 py-16 text-center text-body-sm text-text-tertiary">
        {INVALID_KEY}
      </p>
    );
  }
  return <DetailReady ws={ws} projectKey={projectKey} seq={seq} />;
}

function DetailReady({
  ws,
  projectKey,
  seq,
}: {
  ws: string;
  projectKey: string;
  seq: number;
}) {
  const project = useProject(ws, projectKey);
  const detail = useQaIncidentBySeq(ws, projectKey, project.data?.id, seq);
  const error = project.error ?? detail.error;
  if (error instanceof ApiError && error.status === HttpStatus.NotFound) {
    return <UnviewableDocument />;
  }
  if (error) {
    return (
      <p role="alert" className="px-8 py-6 text-body-sm text-text-danger">
        {errorMessage(error, LOAD_FAILED)}
      </p>
    );
  }
  if (!detail.data) {
    return (
      <div
        aria-busy="true"
        aria-label="장애 리포트를 불러오는 중"
        className="px-8 py-6"
      >
        <Skeleton className="h-8 w-80 rounded-card" />
      </div>
    );
  }
  return <IncidentView ws={ws} projectKey={projectKey} item={detail.data} />;
}

/** 상단 바는 고정하고 문서만 스크롤 */
function IncidentView({
  ws,
  projectKey,
  item,
}: {
  ws: string;
  projectKey: string;
  item: QaIncidentDetail;
}) {
  const { busy, start, status } = useIncidentExport(ws, projectKey, item);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <QaIncidentHeader item={item} exporting={busy} onExport={start} />
      <div className="min-h-0 flex-1 overflow-auto bg-surface-muted">
        <QaIncidentDocument item={item} />
      </div>
      <ExportNotice status={status} />
    </div>
  );
}
