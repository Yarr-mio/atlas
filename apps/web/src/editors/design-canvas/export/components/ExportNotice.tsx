import type { PngExport } from '@/editors/design-canvas/export/hooks/use-png-export';
import { ExportNotice } from '@/shared/export';

/** 편집 메뉴 덮개 안내 자리(notice)에 넘길 내보내기 안내 */
export const exportNotice = (exporter: PngExport) => (
  <ExportNotice status={exporter} />
);
