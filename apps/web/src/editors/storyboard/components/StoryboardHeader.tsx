import type { SelectOption } from '@/ui';
import { Plus } from 'lucide-react';
import { Button, Select } from '@/ui';

export interface StoryboardHeaderProps {
  filter: string;
  options: readonly SelectOption<string>[];
  /** 카드가 없으면 고를 것이 없어 끈다(SB-8) */
  filterDisabled: boolean;
  onFilter: (value: string) => void;
  onAdd: () => void;
}

/** 흰 영역(SB-1 · C06): 제목 "스토리보드" · 기능 · 요구사항 필터 · `＋ 화면 추가` */
export function StoryboardHeader({
  filter,
  options,
  filterDisabled,
  onFilter,
  onAdd,
}: StoryboardHeaderProps) {
  return (
    <header className="flex flex-col gap-3 border-b border-border-subtle bg-surface px-6 pt-5 pb-4">
      <h2 className="text-h2 font-bold text-text">스토리보드</h2>
      <div className="flex items-end justify-between gap-4">
        <div className="w-64">
          <Select
            label="기능 · 요구사항"
            value={filter}
            options={options}
            onChange={onFilter}
            disabled={filterDisabled}
          />
        </div>
        <Button leadingIcon={<Plus aria-hidden />} onClick={onAdd}>
          화면 추가
        </Button>
      </div>
    </header>
  );
}
