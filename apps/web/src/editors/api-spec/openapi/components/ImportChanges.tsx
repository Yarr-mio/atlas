import {
  API_IMPORT_TYPES,
  type ApiImportChange,
  type ApiImportPlan,
} from '@polaris/doc-model';
import { ItemChangeKind } from '@polaris/schema';
import { TAB_LABEL } from '@/editors/api-spec/lib/api-tabs';
import {
  deleteLines,
  keptChanges,
} from '@/editors/api-spec/openapi/lib/import-lines';
import { changedFieldNames } from '@/shared/fixed-doc-field-names';
import { Badge } from '@/ui';

const { added } = ItemChangeKind.enum;
const ADDED = { label: '추가', tone: 'success' } as const;
const UPDATED = { label: '변경', tone: 'info' } as const;
const SHOWN_CHANGES = 200;

/** `추가 1 · 변경 2 · 삭제 0`. 삭제는 남는 항목 안에서 지우는 것까지 센다 */
export function ImportCounts({ plan }: { plan: ApiImportPlan }) {
  const kept = API_IMPORT_TYPES.flatMap((type) => keptChanges(plan[type]));
  const addedCount = kept.filter(({ kind }) => kind === added).length;
  return (
    <div className="flex gap-2">
      <Badge tone={ADDED.tone}>
        {ADDED.label} {addedCount}
      </Badge>
      <Badge tone={UPDATED.tone}>
        {UPDATED.label} {kept.length - addedCount}
      </Badge>
      <Badge tone="danger">삭제 {deleteLines(plan).length}</Badge>
    </div>
  );
}

function ChangeRow({ kind, name, fields }: ApiImportChange) {
  const { label, tone } = kind === added ? ADDED : UPDATED;
  return (
    <li className="flex min-w-0 items-center gap-2 text-body-sm">
      <Badge tone={tone}>{label}</Badge>
      <span className="min-w-0 truncate font-mono">{name}</span>
      <span className="min-w-0 flex-1 truncate text-text-tertiary">
        {changedFieldNames(fields)}
      </span>
    </li>
  );
}

/** 추가 · 변경되는 항목 목록(CM-9 미리보기)과 바뀐 칸 */
export function ImportChanges({ plan }: { plan: ApiImportPlan }) {
  return API_IMPORT_TYPES.map((type) => {
    const changes = keptChanges(plan[type]);
    const rest = changes.length - SHOWN_CHANGES;
    return changes.length === 0 ? null : (
      <section key={type} aria-label={TAB_LABEL[type]}>
        <h3 className="pb-1 text-caption font-medium text-text-secondary">
          {TAB_LABEL[type]} {changes.length}
        </h3>
        <ul className="flex flex-col gap-1">
          {changes.slice(0, SHOWN_CHANGES).map((change, index) => (
            <ChangeRow key={index} {...change} />
          ))}
          {rest > 0 && (
            <li className="text-body-sm text-text-tertiary">
              그 밖에 {rest}개가 더 추가되거나 바뀝니다
            </li>
          )}
        </ul>
      </section>
    );
  });
}
