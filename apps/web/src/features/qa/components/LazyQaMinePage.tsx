import { lazy, Suspense } from 'react';
import type { QaMinePageProps } from '@/features/qa/components/QaMinePage';

const QaMineChunk = lazy(async () => ({
  default: (await import('@/features/qa/components/QaMinePage')).QaMinePage,
}));

/** 내 할 일, 첫 화면 JS에서 빼고 열 때 불러옴 */
export function LazyQaMinePage(props: QaMinePageProps) {
  return (
    <Suspense fallback={null}>
      <QaMineChunk {...props} />
    </Suspense>
  );
}
