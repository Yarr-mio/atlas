import { CanvasHint } from '@/editors/canvas';
import type { IaLinking } from '@/editors/ia/hooks/use-ia-linking';

const PICK_SOURCE = '출발할 항목을 선택하세요 · Esc로 취소';
// 리뷰(2026-12-17): 이 파일 안에서만 쓰는 PICK_TARGET의 export를 뺐다
const PICK_TARGET = '이동할 대상 항목을 선택하세요';

/** 이동 연결 고르기 중 캔버스 위 안내(IA-8) */
export function IaLinkHint({ linking }: { linking: IaLinking | null }) {
  if (!linking) {
    return null;
  }
  return (
    // 리뷰(2026-12-17): 알약 마크업을 canvas의 CanvasHint로 옮겼다(정책 관계 연결과 같은 마크업)
    <CanvasHint>
      {linking.source ? `${PICK_TARGET} · Esc로 취소` : PICK_SOURCE}
    </CanvasHint>
  );
}
