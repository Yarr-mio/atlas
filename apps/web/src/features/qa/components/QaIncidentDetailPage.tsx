import type { QaIncidentDetail } from '@polaris/schema';
import { QaIncidentEditor } from '@/features/qa/components/QaIncidentEditor';
import { QaIncidentFrame } from '@/features/qa/components/QaIncidentFrame';
import { QaIncidentReadView } from '@/features/qa/components/QaIncidentReadView';
import { useCanEditQa } from '@/features/qa/hooks/use-can-edit-qa';
import { useQaIncidentBySeq } from '@/features/qa/hooks/use-qa-incidents';
import { parseQaIncidentKey } from '@/features/qa/lib/incident-key';
import { useProject } from '@/features/project';
import { UnviewableDocument } from '@/features/unviewable-document';
import { ApiError, errorMessage, HttpStatus } from '@/shared/api-client';
import { Skeleton } from '@/ui';

const INVALID_KEY = 'INC 번호 형식이 올바르지 않습니다';
const LOAD_FAILED = '장애 리포트를 불러오지 못했습니다.';

export interface QaIncidentDetailPageProps {
  ws: string;
  projectKey: string;
  /** 주소의 INC 번호 */
  incidentKey: string;
}

/** 장애 리포트 문서 화면, 조회와 편집 */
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
  // 다시 읽기만 실패하면 편집기 유지
  if (error && !detail.data) {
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
  return (
    <IncidentView
      key={detail.data.id}
      ws={ws}
      projectKey={projectKey}
      item={detail.data}
    />
  );
}

/** 편집 권한이 있으면 함께 편집, 없으면 읽기 전용 */
function IncidentView({
  ws,
  projectKey,
  item,
}: {
  ws: string;
  projectKey: string;
  item: QaIncidentDetail;
}) {
  const canEdit = useCanEditQa(ws);
  if (canEdit) {
    return <QaIncidentEditor ws={ws} projectKey={projectKey} item={item} />;
  }
  return (
    <QaIncidentFrame
      ws={ws}
      projectKey={projectKey}
      item={item}
      latest={() => item}
    >
      <QaIncidentReadView ws={ws} projectKey={projectKey} item={item} />
    </QaIncidentFrame>
  );
}
