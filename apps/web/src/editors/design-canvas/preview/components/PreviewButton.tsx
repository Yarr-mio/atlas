import { Play } from 'lucide-react';
import { Button } from '@/ui';

export interface PreviewButtonProps {
  /** 카드 프레임이 없으면 끈다(CV-E) */
  disabled: boolean;
  onClick: () => void;
}

/** 캔버스 오른쪽 위 `▶ 미리보기`(PV-1) */
export function PreviewButton({ disabled, onClick }: PreviewButtonProps) {
  return (
    <Button
      size="sm"
      variant="secondary"
      leadingIcon={<Play />}
      disabled={disabled}
      onClick={onClick}
    >
      미리보기
    </Button>
  );
}
