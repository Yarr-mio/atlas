import { selectPolicyTableTitles } from '@polaris/doc-model';
import type * as Y from 'yjs';
import type { CsvImportPlan } from '@/editors/policy/csv/hooks/use-csv-import-plan';
import { NEW_TABLE } from '@/editors/policy/csv/hooks/use-import-target';
import { useDocSelector } from '@/shared/collab';
import { Select, type SelectOption } from '@/ui';

export interface CsvImportOptionsProps {
  doc: Y.Doc;
  plan: CsvImportPlan;
}

/** 가져오기 설정(POL-10): `첫 줄을 열 이름으로 사용` · 가져올 표(새 표 / 기존 표) */
export function CsvImportOptions({ doc, plan }: CsvImportOptionsProps) {
  const tables = useDocSelector(doc, selectPolicyTableTitles);
  const options: SelectOption<string>[] = [
    { value: NEW_TABLE, label: '새 표' },
    ...tables.map((table) => ({ value: table.id, label: table.title })),
  ];
  return (
    <div className="flex items-end gap-4">
      <div className="w-60">
        <Select
          label="가져올 표"
          value={plan.target}
          options={options}
          onChange={plan.setTarget}
        />
      </div>
      <label className="flex h-9 items-center gap-2 text-body-sm text-text">
        <input
          type="checkbox"
          className="size-4 accent-accent"
          checked={plan.useHeader}
          onChange={(event) => plan.setUseHeader(event.currentTarget.checked)}
        />
        첫 줄을 열 이름으로 사용
      </label>
    </div>
  );
}
