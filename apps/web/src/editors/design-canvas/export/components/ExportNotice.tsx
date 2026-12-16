import type { PngExport } from '@/editors/design-canvas/export/hooks/use-png-export';
import { Toast } from '@/ui';

/** 내보내기 실패 안내(아래 가운데 토스트, 닫기 전까지 남는다) */
export function ExportNotice({ exporter }: { exporter: PngExport }) {
  return exporter.message ? (
    <div className="fixed bottom-6 left-1/2 z-20 -translate-x-1/2">
      <Toast tone="danger" onDismiss={exporter.clearMessage}>
        {exporter.message}
      </Toast>
    </div>
  ) : null;
}
