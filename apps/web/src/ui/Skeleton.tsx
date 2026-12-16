import { cx } from '@/ui/cx';

export interface SkeletonProps {
  /** 크기 · 모양(예: h-4 w-32 rounded-card) */
  className?: string;
}

/** 내용을 받는 동안 그 자리를 보여 주는 회색 블록. 읽어 주는 대상에서 빠진다 */
export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cx(
        'rounded-sm bg-surface-muted motion-safe:animate-pulse',
        className,
      )}
    />
  );
}
