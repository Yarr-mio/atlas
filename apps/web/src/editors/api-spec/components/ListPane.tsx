import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { IconButton } from '@/ui';

export interface ListPaneProps {
  /** `엔드포인트` · `스키마` */
  title: string;
  count: number;
  addLabel: string;
  onAdd: () => void;
  list: ReactNode;
  detail: ReactNode;
}

/** 왼쪽 목록과 오른쪽 상세(D12 · D12-2) */
export function ListPane({
  title,
  count,
  addLabel,
  onAdd,
  list,
  detail,
}: ListPaneProps) {
  return (
    <div className="flex min-h-0 flex-1 max-md:flex-col">
      <nav
        aria-label={`${title} 목록`}
        className="flex w-58 shrink-0 flex-col overflow-y-auto border-r border-border-subtle p-3 max-md:max-h-60 max-md:w-full max-md:border-r-0 max-md:border-b"
      >
        <div className="flex h-5 items-center justify-between pl-2">
          <h2 className="text-caption font-medium text-text-secondary">
            {title} {count}
          </h2>
          <IconButton
            size="sm"
            variant="ghost"
            label={addLabel}
            icon={<Plus aria-hidden />}
            onClick={onAdd}
          />
        </div>
        {list}
      </nav>
      <div className="min-w-0 flex-1 overflow-y-auto p-5">{detail}</div>
    </div>
  );
}

/** 고를 항목이 하나도 없을 때의 상세 자리 */
export function EmptyDetail({ children }: { children: ReactNode }) {
  return <p className="text-body-sm text-text-tertiary">{children}</p>;
}
