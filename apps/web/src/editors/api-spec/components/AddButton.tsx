import { Plus } from 'lucide-react';
import { Button } from '@/ui';

export interface AddButtonProps {
  label: string;
  onAdd: () => void;
}

/** 표 · 목록 아래 `＋ 필드 추가` */
export function AddButton({ label, onAdd }: AddButtonProps) {
  return (
    <Button
      size="sm"
      variant="ghost"
      leadingIcon={<Plus aria-hidden />}
      onClick={onAdd}
      className="-ml-2.5 self-start"
    >
      {label}
    </Button>
  );
}
