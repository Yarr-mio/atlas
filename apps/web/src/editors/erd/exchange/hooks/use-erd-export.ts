import { selectErd } from '@polaris/doc-model';
import { useCallback } from 'react';
import type * as Y from 'yjs';
import { writeDbml } from '@/editors/erd/exchange/lib/write-dbml';
import {
  type CanvasCapture,
  canvasPng,
  downloadFile,
  type ExportStatus,
  fileNameOf,
} from '@/shared/export';
import { useAction } from '@/shared/use-action';

const FILE_NAME = 'ERD';
const PNG_EXT = 'png';
const DBML_EXT = 'dbml';
const DBML_TYPE = 'text/plain;charset=utf-8';
const PNG_FAILED = 'PNG로 내보내지 못했습니다. 다시 시도해 주세요.';
const NO_OP = () => undefined;

/** 내보내기: DBML(테이블 · 컬럼 · 관계) · PNG(캔버스 전체 그림) 파일로 내려받는다 */
export function useErdExport(doc: Y.Doc, capture: CanvasCapture | null) {
  const { busy, message, run, clearMessage } = useAction(NO_OP, PNG_FAILED);
  const exportDbml = useCallback(() => {
    const blob = new Blob([writeDbml(selectErd(doc))], { type: DBML_TYPE });
    downloadFile(blob, fileNameOf(FILE_NAME, FILE_NAME, DBML_EXT));
  }, [doc]);
  const exportPng = useCallback(() => {
    if (capture) {
      void run(async () => {
        const { canvas } = await capture();
        const blob = await canvasPng(canvas);
        downloadFile(blob, fileNameOf(FILE_NAME, FILE_NAME, PNG_EXT));
      });
    }
  }, [capture, run]);
  const status: ExportStatus = {
    message,
    clearMessage,
    notice: undefined,
    clearNotice: NO_OP,
  };
  return { busy, exportDbml, exportPng, status };
}
