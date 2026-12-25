import { lazy, Suspense } from 'react';
import type { QaCaseDetailPageProps } from '@/features/qa/components/QaCaseDetailPage';

const QaCaseDetailChunk = lazy(async () => ({
  default: (await import('@/features/qa/components/QaCaseDetailPage'))
    .QaCaseDetailPage,
}));

/** QA 건 상세, 첫 화면 JS에서 빼고 열 때 불러옴 */
export function LazyQaCaseDetailPage(props: QaCaseDetailPageProps) {
  return (
    <Suspense fallback={null}>
      <QaCaseDetailChunk {...props} />
    </Suspense>
  );
}
