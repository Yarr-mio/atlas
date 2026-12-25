import type { QaIncidentDetail } from '@polaris/schema';
import { useMemo } from 'react';
import { QaIncidentBlocks } from '@/features/qa/components/QaIncidentBlocks';
import { QaIncidentDocument } from '@/features/qa/components/QaIncidentDocument';
import { QaIncidentInfoTable } from '@/features/qa/components/QaIncidentInfoTable';
import { incidentSections } from '@/features/qa/lib/incident-view';
import { cachedDownloadUrls } from '@/shared/asset-url-cache';

/** 저장된 내용을 읽기 전용으로 보임, 편집 연결 전과 편집 권한이 없을 때 */
export function QaIncidentReadView({
  ws,
  projectKey,
  item,
}: {
  ws: string;
  projectKey: string;
  item: QaIncidentDetail;
}) {
  const resolveUrl = useMemo(
    () => cachedDownloadUrls({ ws, projectKey }),
    [ws, projectKey],
  );
  return (
    <QaIncidentDocument
      item={item}
      info={
        <QaIncidentInfoTable
          ws={ws}
          projectKey={projectKey}
          type={item.type}
          content={item.content}
        />
      }
      sections={incidentSections(item)}
      renderBody={({ body }) => (
        <div className="flex flex-col gap-2 text-body-lg">
          <QaIncidentBlocks nodes={body} resolveUrl={resolveUrl} />
        </div>
      )}
    />
  );
}
