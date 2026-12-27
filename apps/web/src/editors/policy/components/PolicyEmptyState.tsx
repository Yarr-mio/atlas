import { Plus, Shield } from 'lucide-react';
import { Button } from '@/ui';

export interface PolicyEmptyStateProps {
  onAddTable: () => void;
  onImportCsv: () => void;
}

/** 빈 정책 정의표(C23): 가운데 카드. 캔버스 안(panels)에 둬서 카드 위에서도 팀원 포인터가 이어진다 */
export function PolicyEmptyState({
  onAddTable,
  onImportCsv,
}: PolicyEmptyStateProps) {
  return (
    <div className="pointer-events-none absolute inset-0 z-canvas-hint flex items-center justify-center">
      <section
        aria-label="빈 정책 정의표"
        className="pointer-events-auto flex w-90 flex-col items-center gap-2 rounded-card border border-dashed border-border bg-surface px-6 py-8 text-center shadow-card"
      >
        <span className="flex size-10 items-center justify-center rounded-control bg-accent-subtle text-icon-accent [&_svg]:size-5">
          <Shield aria-hidden />
        </span>
        <h2 className="text-body font-bold">아직 정책 표가 없습니다</h2>
        <p className="text-body-sm text-text-secondary">
          표를 추가하거나 CSV를 가져오세요
        </p>
        <div className="mt-2 flex gap-2">
          <Button size="sm" leadingIcon={<Plus />} onClick={onAddTable}>
            표 추가
          </Button>
          <Button size="sm" variant="secondary" onClick={onImportCsv}>
            CSV 가져오기
          </Button>
        </div>
      </section>
    </div>
  );
}
