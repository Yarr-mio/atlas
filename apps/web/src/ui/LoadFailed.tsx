import { Button } from '@/ui/Button';
import { cx } from '@/ui/cx';

export interface LoadFailedProps {
  message: string;
  onRetry: () => void;
  className?: string;
}

/** 목록 · 부품 자리 하나를 불러오지 못했을 때: 이유와 `다시 시도` */
export function LoadFailed({ message, onRetry, className }: LoadFailedProps) {
  return (
    <div
      role="alert"
      className={cx('flex flex-col items-start gap-2', className)}
    >
      <p className="text-body-sm text-text-danger">{message}</p>
      <Button variant="secondary" size="sm" onClick={onRetry}>
        다시 시도
      </Button>
    </div>
  );
}
