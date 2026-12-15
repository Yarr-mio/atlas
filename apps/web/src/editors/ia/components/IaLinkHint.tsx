import type { IaLinking } from '@/editors/ia/hooks/use-ia-linking';

const PICK_SOURCE = '출발할 항목을 선택하세요 · Esc로 취소';
export const PICK_TARGET = '이동할 대상 항목을 선택하세요';

/** 이동 연결 고르기 중 캔버스 위 안내(IA-8) */
export function IaLinkHint({ linking }: { linking: IaLinking | null }) {
  if (!linking) {
    return null;
  }
  return (
    <div
      role="status"
      className="pointer-events-none absolute top-3 left-1/2 z-10 -translate-x-1/2 rounded-control bg-surface-inverse px-3 py-1.5 text-body-sm text-text-inverse shadow-popover"
    >
      {linking.source ? `${PICK_TARGET} · Esc로 취소` : PICK_SOURCE}
    </div>
  );
}
