import { BlankCanvas } from '@/features/planning-document/components/BlankCanvas';
import { useScreensView } from '@/features/planning-document/hooks/use-screens-view';
import { ScreensView } from '@/features/planning-document/lib/screens-view';
import { Skeleton } from '@/ui';

const CARD_SLOTS = 2;
const LAYER_SLOTS = 4;

function StoryboardSkeleton() {
  return (
    <div className="flex min-h-full flex-col">
      <div className="flex flex-col gap-3 border-b border-border-subtle bg-surface px-6 pt-5 pb-4">
        <Skeleton className="h-7 w-32" />
        <Skeleton className="h-9 w-64" />
      </div>
      <div className="grid flex-1 content-start gap-4 bg-surface-canvas p-6 2xl:grid-cols-2">
        {Array.from({ length: CARD_SLOTS }, (_, index) => (
          <div
            key={index}
            className="flex flex-col gap-4 rounded-card border border-border bg-surface p-5"
          >
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-48 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

function CanvasSkeleton() {
  return (
    <div className="flex h-full">
      <div className="flex h-full w-60 shrink-0 flex-col gap-3 border-r border-border bg-surface px-4 py-4">
        <Skeleton className="h-5 w-20" />
        {Array.from({ length: LAYER_SLOTS }, (_, index) => (
          <Skeleton key={index} className="h-4 w-full" />
        ))}
      </div>
      <BlankCanvas />
    </div>
  );
}

/** 화면 설계 내용을 받는 동안(C+10): 고른 보기 모양의 스켈레톤 */
export function ScreensSkeleton() {
  const { view } = useScreensView();
  return (
    <div role="status" aria-label="화면 설계를 불러오는 중" className="h-full">
      {view === ScreensView.Canvas ? (
        <CanvasSkeleton />
      ) : (
        <StoryboardSkeleton />
      )}
    </div>
  );
}
