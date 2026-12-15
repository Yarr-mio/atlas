import { useExpiringState } from '@/shared/use-expiring-state';

const TOAST_MS = 4000;

/** 잠깐 보였다 사라지는 Toast 문구 하나 */
export function useToastMessage() {
  // 리뷰(2026-12-17): 타이머 효과를 shared/use-expiring-state로 옮겼다
  const [message, show] = useExpiringState<string>(TOAST_MS);
  return { message, show };
}
