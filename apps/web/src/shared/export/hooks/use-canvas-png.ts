import { useCallback } from 'react';
import type { CanvasCapture } from '@/shared/export/hooks/canvas-capture-context';
import type { ExportStatus } from '@/shared/export/components/ExportNotice';
import { canvasPng } from '@/shared/export/lib/canvas-size';
import { downloadFile, fileNameOf } from '@/shared/export/lib/download-file';
import { useAction } from '@/shared/use-action';

const PNG_EXT = 'png';
const PNG_FAILED = 'PNG로 내보내지 못했습니다. 다시 시도해 주세요.';
const NO_OP = () => undefined;

/** 캔버스 전체 그림을 PNG 파일로 내려받는다. status는 ExportNotice에 넘긴다 */
export function useCanvasPng(name: string, capture: CanvasCapture | null) {
  const { busy, message, run, clearMessage } = useAction(NO_OP, PNG_FAILED);
  const exportPng = useCallback(() => {
    if (capture) {
      void run(async () => {
        const { canvas } = await capture();
        const blob = await canvasPng(canvas);
        downloadFile(blob, fileNameOf(name, name, PNG_EXT));
      });
    }
  }, [name, capture, run]);
  const status: ExportStatus = {
    message,
    clearMessage,
    notice: undefined,
    clearNotice: NO_OP,
  };
  return { busy, exportPng, status };
}
