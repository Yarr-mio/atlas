import { Database, Plus } from 'lucide-react';
import { Button } from '@/ui';

export interface ErdEmptyStateProps {
  onAddTable: () => void;
  onImport: () => void;
}

/** 빈 ERD: 가운데 카드(정책 정의표 C23과 같은 모양) */
export function ErdEmptyState({ onAddTable, onImport }: ErdEmptyStateProps) {
  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
      <section
        aria-label="빈 ERD"
        className="pointer-events-auto flex w-90 flex-col items-center gap-2 rounded-card border border-dashed border-border bg-surface px-6 py-8 text-center shadow-card"
      >
        <span className="flex size-10 items-center justify-center rounded-control bg-accent-subtle text-icon-accent [&_svg]:size-5">
          <Database aria-hidden />
        </span>
        <h2 className="text-body font-bold">아직 테이블이 없습니다</h2>
        <p className="break-keep text-body-sm text-text-secondary">
          테이블을 추가하거나 DBML · Prisma schema를 가져오세요
        </p>
        <div className="mt-2 flex gap-2">
          <Button size="sm" leadingIcon={<Plus />} onClick={onAddTable}>
            테이블 추가
          </Button>
          <Button size="sm" variant="secondary" onClick={onImport}>
            가져오기
          </Button>
        </div>
      </section>
    </div>
  );
}
