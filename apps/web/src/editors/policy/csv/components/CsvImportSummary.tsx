import type { CsvImportPlan } from '@/editors/policy/csv/hooks/use-csv-import-plan';
import { Badge, Button } from '@/ui';

/** 판정 개수와 겹친 행 한꺼번에 정하기(미리보기에 다 보이지 않는 행까지) */
export function CsvImportSummary({ plan }: { plan: CsvImportPlan }) {
  const { counts } = plan;
  return (
    <div className="flex items-center gap-2">
      <Badge tone="success">새 행 {counts.new}</Badge>
      <Badge tone="warning">코드 겹침 {counts.conflict}</Badge>
      <Badge tone="danger">잘못된 행 {counts.invalid}</Badge>
      {counts.conflict > 0 && (
        <div className="ml-auto flex gap-1">
          <Button size="sm" variant="ghost" onClick={() => plan.setAll(false)}>
            모두 건너뛰기
          </Button>
          <Button size="sm" variant="ghost" onClick={() => plan.setAll(true)}>
            모두 덮어쓰기
          </Button>
        </div>
      )}
    </div>
  );
}
