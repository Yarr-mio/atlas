import { X } from 'lucide-react';
import { IconButton } from '@/ui';

export interface RemoveButtonProps {
  label: string;
  onRemove: () => void;
}

/** 줄 지우기. 그 줄(`group`)에 올리거나 포커스가 오면 보인다 */
export function RemoveButton({ label, onRemove }: RemoveButtonProps) {
  return (
    <IconButton
      size="sm"
      variant="ghost"
      label={label}
      icon={<X aria-hidden />}
      onClick={onRemove}
      className="opacity-0 group-focus-within:opacity-100 group-hover:opacity-100"
    />
  );
}
