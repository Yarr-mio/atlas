import type { PngExport } from '@/editors/design-canvas/export/hooks/use-png-export';
import { Toast } from '@/ui';

/** 내보내기 실패 · 못 읽은 이미지 안내(아래 가운데 토스트, 닫기 전까지 남는다) */
export function ExportNotice({ exporter }: { exporter: PngExport }) {
  const { message, clearMessage, notice, clearNotice } = exporter;
  const text = message ?? notice;
  return text ? (
    <div className="fixed bottom-6 left-1/2 z-20 -translate-x-1/2">
      <Toast tone="danger" onDismiss={message ? clearMessage : clearNotice}>
        {text}
      </Toast>
    </div>
  ) : null;
}
