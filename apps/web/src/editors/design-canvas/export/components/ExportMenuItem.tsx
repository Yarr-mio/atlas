import type { PngExport } from '@/editors/design-canvas/export/hooks/use-png-export';
import { MenuItem } from '@/ui';

/** 노드 우클릭 메뉴 `PNG로 내보내기`(CV-33): 그룹 · 프레임 하나를 골랐을 때만 켜진다 */
export function ExportMenuItem({
  exporter,
  onClose,
}: {
  exporter: PngExport;
  onClose: () => void;
}) {
  return (
    <MenuItem
      disabled={!exporter.enabled || exporter.busy}
      onSelect={() => {
        onClose();
        exporter.exportPng();
      }}
    >
      PNG로 내보내기
    </MenuItem>
  );
}
