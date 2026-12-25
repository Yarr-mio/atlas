import type { QaIncidentDetail } from '@polaris/schema';
import type { ReactNode } from 'react';
import { QaIncidentHeader } from '@/features/qa/components/QaIncidentHeader';
import { useIncidentExport } from '@/features/qa/hooks/use-incident-export';
import { useNamedIncident } from '@/features/qa/hooks/use-qa-incident-bugs';
import { ExportNotice } from '@/shared/export';

export interface QaIncidentFrameProps {
  ws: string;
  projectKey: string;
  item: QaIncidentDetail;
  /** 내보낼 때의 내용 */
  latest: () => QaIncidentDetail;
  /** 함께 보는 팀원 자리 */
  presence?: ReactNode;
  children: ReactNode;
}

/** 상단 바는 고정하고 문서만 스크롤 */
export function QaIncidentFrame({
  ws,
  projectKey,
  item,
  latest,
  presence,
  children,
}: QaIncidentFrameProps) {
  const named = useNamedIncident(ws, projectKey);
  const { busy, start, status } = useIncidentExport(ws, projectKey, () =>
    named(latest()),
  );
  return (
    <div className="flex h-full min-h-0 flex-col">
      <QaIncidentHeader
        item={item}
        exporting={busy}
        onExport={start}
        presence={presence}
      />
      <div className="min-h-0 flex-1 overflow-auto bg-surface-muted">
        {children}
      </div>
      <ExportNotice status={status} />
    </div>
  );
}
