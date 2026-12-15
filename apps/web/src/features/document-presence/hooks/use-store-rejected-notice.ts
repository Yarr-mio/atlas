import { useState } from 'react';
import type { Notice } from '@/features/document-presence/hooks/use-disconnect-notice';
import type { CollabConnection } from '@/shared/collab';

/** 서버가 저장 검증에 실패했다고 알리면 오류 토스트를 연다(LB-6c). 새 신호마다 다시 연다 */
export function useStoreRejectedNotice(
  storeRejected: CollabConnection['storeRejected'],
): Notice {
  const [dismissed, setDismissed] = useState(storeRejected);
  return {
    open: storeRejected !== null && storeRejected !== dismissed,
    dismiss: () => setDismissed(storeRejected),
  };
}
