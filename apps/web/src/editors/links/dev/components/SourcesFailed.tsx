import { useContractSources } from '@/editors/links/dev/hooks/contract-sources-context';
import { LoadFailed } from '@/ui';

const MESSAGE = '이어진 기획 항목을 불러오지 못했습니다.';

/** 엔드포인트 · 테이블에 이어진 기획 항목을 읽지 못했을 때 그 자리에 보인다. "연결 없음"과 구별된다 */
export function SourcesFailed() {
  const { reload } = useContractSources();
  return <LoadFailed message={MESSAGE} onRetry={reload} />;
}
