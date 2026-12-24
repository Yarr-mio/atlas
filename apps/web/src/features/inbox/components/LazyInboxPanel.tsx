import { CatchBoundary } from '@tanstack/react-router';
import { lazy, Suspense, useState } from 'react';
import type { InboxPanelProps } from '@/features/inbox/components/InboxPanel';
import { LoadFailed } from '@/ui';

const FAILED =
  '받은 요청을 열지 못했습니다. 계속되면 페이지를 새로 고쳐 주세요.';

/** lazy는 한 번 실패하면 그 결과를 계속 돌려주므로, 다시 시도할 때마다 새로 만든다 */
const panelChunk = () =>
  lazy(async () => ({
    default: (await import('@/features/inbox/components/InboxPanel'))
      .InboxPanel,
  }));

/** C17 팝오버 안. 첫 화면 JS에 들지 않게 처음 열 때 불러오고, 실패하면 이 자리에만 알린다 */
export function LazyInboxPanel(props: InboxPanelProps) {
  const [chunk, setChunk] = useState(() => ({ Panel: panelChunk(), tries: 0 }));
  const { Panel, tries } = chunk;
  const retry = () => setChunk({ Panel: panelChunk(), tries: tries + 1 });
  return (
    <CatchBoundary
      getResetKey={() => tries}
      errorComponent={() => (
        <LoadFailed message={FAILED} onRetry={retry} className="w-100 p-3" />
      )}
    >
      <Suspense fallback={<div className="h-40 w-100" />}>
        <Panel {...props} />
      </Suspense>
    </CatchBoundary>
  );
}
