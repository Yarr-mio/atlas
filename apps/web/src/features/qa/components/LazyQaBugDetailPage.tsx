import { lazy, Suspense } from 'react';
import type { QaBugDetailPageProps } from '@/features/qa/components/QaBugDetailPage';

const QaBugDetailChunk = lazy(async () => ({
  default: (await import('@/features/qa/components/QaBugDetailPage'))
    .QaBugDetailPage,
}));

/** 버그 리포트 상세, 첫 화면 JS에서 빼고 열 때 불러옴 */
export function LazyQaBugDetailPage(props: QaBugDetailPageProps) {
  return (
    <Suspense fallback={null}>
      <QaBugDetailChunk {...props} />
    </Suspense>
  );
}
