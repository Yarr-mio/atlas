import type { PlanningKind } from '@polaris/schema';
import { useParams } from '@tanstack/react-router';
import { useCallback, useMemo, useState } from 'react';
import type * as Y from 'yjs';
import type { ExportFormat } from '@/features/planning-document/lib/export-file-name';
import { cachedDownloadUrls } from '@/shared/asset-url-cache';
import {
  type CanvasCapture,
  downloadFile,
  missingImagesMessage,
} from '@/shared/export';
import { useAction } from '@/shared/use-action';

export const EXPORT_FAILED_MESSAGE =
  '파일로 내보내지 못했습니다. 다시 시도해 주세요.';

const NO_OP = () => undefined;
const NONE = 0;

/**
 * 문서 머리 `⋯`의 Word · PDF 내보내기(PRD-14): 지금 문서를 파일로 만들어 내려받는다. 만드는 코드는 이때 받는다.
 * 실패하면 message, 이미지를 못 읽어 자리 표시로 넣었으면 notice(파일은 내려받았다)
 */
export function useDocumentExport(
  kind: PlanningKind,
  doc: Y.Doc,
  capture: CanvasCapture | null,
) {
  const { ws = '', projectKey = '' } = useParams({ strict: false });
  const resolveImage = useMemo(
    () => cachedDownloadUrls({ ws, projectKey }),
    [ws, projectKey],
  );
  const { busy, message, run, clearMessage } = useAction(
    NO_OP,
    EXPORT_FAILED_MESSAGE,
  );
  const [missing, setMissing] = useState(NONE);
  const start = useCallback(
    (format: ExportFormat) => {
      setMissing(NONE);
      void run(async () => {
        const { exportPlanningDocument } =
          await import('@/features/planning-document/lib/planning-export');
        const made = await exportPlanningDocument({
          kind,
          format,
          doc,
          resolveImage,
          capture,
        });
        downloadFile(made.file, made.name);
        setMissing(made.missingImages);
      });
    },
    [kind, doc, resolveImage, capture, run],
  );
  const notice = missing > NONE ? missingImagesMessage(missing) : undefined;
  const clearNotice = useCallback(() => setMissing(NONE), []);
  return { busy, start, message, clearMessage, notice, clearNotice };
}

export type DocumentExport = ReturnType<typeof useDocumentExport>;
