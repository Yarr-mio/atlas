import type { QaIncidentDetail } from '@polaris/schema';
import { useState } from 'react';
import type { IncidentExportFormat } from '@/features/qa/lib/incident-labels';
import { cachedDownloadUrls } from '@/shared/asset-url-cache';
import {
  downloadFile,
  type ExportStatus,
  missingImagesMessage,
} from '@/shared/export';
import { useAction } from '@/shared/use-action';

const EXPORT_FAILED = '파일로 내보내지 못했습니다. 다시 시도해 주세요.';
const NO_OP = () => undefined;

/** 지금 내용을 Word, PDF로 내려받기, 만드는 코드는 누를 때 불러옴 */
export function useIncidentExport(
  ws: string,
  projectKey: string,
  latest: () => QaIncidentDetail,
) {
  const { busy, message, run, clearMessage } = useAction(NO_OP, EXPORT_FAILED);
  const [missing, setMissing] = useState(0);
  const start = (format: IncidentExportFormat) => {
    setMissing(0);
    void run(async () => {
      const { exportIncident } =
        await import('@/features/qa/lib/incident-export');
      const made = await exportIncident(
        latest(),
        format,
        cachedDownloadUrls({ ws, projectKey }),
      );
      downloadFile(made.file, made.name);
      setMissing(made.missingImages);
    });
  };
  const status: ExportStatus = {
    message,
    clearMessage,
    notice: missing > 0 ? missingImagesMessage(missing) : undefined,
    clearNotice: () => setMissing(0),
  };
  return { busy, start, status };
}
