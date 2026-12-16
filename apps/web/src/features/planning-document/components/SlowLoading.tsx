import { EditorLoading } from '@/features/planning-document/components/EditorLoading';
import { useElapsed } from '@/features/planning-document/hooks/use-elapsed';

/** 이만큼 넘게 받는 중일 때만 로딩을 보인다. 빨리 끝나면 아예 보이지 않는다(C+10) */
export const SLOW_LOADING_DELAY_MS = 500;

/** 받는 중 안내. 오래 걸릴 때만 나타난다 */
export function SlowLoading() {
  return useElapsed(SLOW_LOADING_DELAY_MS) ? <EditorLoading /> : null;
}
