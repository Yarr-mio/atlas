import { Toast } from '@/ui';

/** 내보내기 상태: 실패 문구(message)와 못 읽은 이미지 안내(notice) */
export interface ExportStatus {
  readonly message: string | undefined;
  readonly clearMessage: () => void;
  readonly notice: string | undefined;
  readonly clearNotice: () => void;
}

/** 내보내기 실패 · 못 읽은 이미지 안내(아래 가운데 토스트, 닫기 전까지 남는다) */
export function ExportNotice({ status }: { status: ExportStatus }) {
  const { message, clearMessage, notice, clearNotice } = status;
  const text = message ?? notice;
  return text ? (
    <div className="fixed bottom-6 left-1/2 z-20 -translate-x-1/2">
      <Toast tone="danger" onDismiss={message ? clearMessage : clearNotice}>
        {text}
      </Toast>
    </div>
  ) : null;
}
