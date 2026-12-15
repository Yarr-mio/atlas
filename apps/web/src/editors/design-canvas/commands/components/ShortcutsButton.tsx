import { CircleHelp } from 'lucide-react';
import { IconButton } from '@/ui';

/** 오른쪽 위 `?`(CV-27): 단축키 표 열기 */
export function ShortcutsButton({ onClick }: { onClick: () => void }) {
  return (
    <IconButton
      variant="secondary"
      size="sm"
      label="단축키 표"
      icon={<CircleHelp />}
      onClick={onClick}
    />
  );
}
