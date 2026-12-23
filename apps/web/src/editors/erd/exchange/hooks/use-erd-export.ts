import { selectErd } from '@polaris/doc-model';
import { useCallback } from 'react';
import type * as Y from 'yjs';
import { writeDbml } from '@/editors/erd/exchange/lib/write-dbml';
import {
  type CanvasCapture,
  downloadFile,
  fileNameOf,
  useCanvasPng,
} from '@/shared/export';

const FILE_NAME = 'ERD';
const DBML_EXT = 'dbml';
const DBML_TYPE = 'text/plain;charset=utf-8';

/** 내보내기: DBML(테이블 · 컬럼 · 관계) · PNG(캔버스 전체 그림) 파일로 내려받는다 */
export function useErdExport(doc: Y.Doc, capture: CanvasCapture | null) {
  const png = useCanvasPng(FILE_NAME, capture);
  const exportDbml = useCallback(() => {
    const blob = new Blob([writeDbml(selectErd(doc))], { type: DBML_TYPE });
    downloadFile(blob, fileNameOf(FILE_NAME, FILE_NAME, DBML_EXT));
  }, [doc]);
  return { ...png, exportDbml };
}
