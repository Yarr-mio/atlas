import { lazy, Suspense } from 'react';
import type { InboxPanelProps } from '@/features/inbox/components/InboxPanel';

const PanelChunk = lazy(async () => ({
  default: (await import('@/features/inbox/components/InboxPanel')).InboxPanel,
}));

/** C17 팝오버 안. 첫 화면 JS에 들지 않게 처음 열 때 불러온다 */
export function LazyInboxPanel(props: InboxPanelProps) {
  return (
    <Suspense fallback={<div className="h-40 w-100" />}>
      <PanelChunk {...props} />
    </Suspense>
  );
}
