import { lazy, Suspense } from 'react';
import type { QaBugListPageProps } from '@/features/qa/components/QaBugListPage';

const QaBugListChunk = lazy(async () => ({
  default: (await import('@/features/qa/components/QaBugListPage'))
    .QaBugListPage,
}));

/** 버그 리포트 목록, 첫 화면 JS에서 빼고 열 때 불러옴 */
export function LazyQaBugListPage(props: QaBugListPageProps) {
  return (
    <Suspense fallback={null}>
      <QaBugListChunk {...props} />
    </Suspense>
  );
}
