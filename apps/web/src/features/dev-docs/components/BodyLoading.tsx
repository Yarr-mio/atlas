import { Skeleton } from '@/ui';

/** 본문을 불러오는 중(D06) */
export function BodyLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="불러오는 중"
      className="flex flex-col gap-3"
    >
      <Skeleton className="h-6 w-48" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-2/3" />
    </div>
  );
}
