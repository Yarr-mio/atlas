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

/** 편집 메뉴 덮개 안내 자리(notice)에 넘길 내보내기 안내 */
export const exportNotice = (exporter: PngExport) => (
  <ExportNotice exporter={exporter} />
);
