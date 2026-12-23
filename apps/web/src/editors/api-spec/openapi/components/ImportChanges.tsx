import {
  API_IMPORT_TYPES,
  type ApiImportChange,
  type ApiImportPlan,
} from '@polaris/doc-model';
import { ItemChangeKind } from '@polaris/schema';
import { TAB_LABEL } from '@/editors/api-spec/lib/api-tabs';
import { changedFieldNames } from '@/shared/fixed-doc-field-names';
import { Badge, type BadgeTone } from '@/ui';

const { added, updated, deleted } = ItemChangeKind.enum;
const KIND: Readonly<
  Partial<Record<ItemChangeKind, { label: string; tone: BadgeTone }>>
> = {
  [added]: { label: '추가', tone: 'success' },
  [updated]: { label: '변경', tone: 'info' },
  [deleted]: { label: '삭제', tone: 'danger' },
};
const SHOWN_CHANGES = 200;

const countOf = (changes: readonly ApiImportChange[], kind: ItemChangeKind) =>
  changes.filter((change) => change.kind === kind).length;

/** `추가 1 · 변경 2 · 삭제 0` */
export function ImportCounts({ plan }: { plan: ApiImportPlan }) {
  const changes = API_IMPORT_TYPES.flatMap((type) => plan[type]);
  return (
    <div className="flex gap-2">
      {[added, updated, deleted].map((kind) => (
        <Badge key={kind} tone={KIND[kind]?.tone}>
          {KIND[kind]?.label} {countOf(changes, kind)}
        </Badge>
      ))}
    </div>
  );
}

/** 바뀔 항목 목록(CM-9 미리보기): 종류별로 추가 · 변경 · 삭제와 바뀐 칸 */
export function ImportChanges({ plan }: { plan: ApiImportPlan }) {
  return (
    <div className="flex max-h-80 flex-col gap-4 overflow-y-auto rounded-control border border-border p-3">
      {API_IMPORT_TYPES.filter((type) => plan[type].length > 0).map((type) => {
        const changes = plan[type];
        const rest = changes.length - SHOWN_CHANGES;
        return (
          <section key={type} aria-label={TAB_LABEL[type]}>
            <h3 className="pb-1 text-caption font-medium text-text-secondary">
              {TAB_LABEL[type]} {changes.length}
            </h3>
            <ul className="flex flex-col gap-1">
              {changes.slice(0, SHOWN_CHANGES).map((change, index) => (
                <li
                  key={index}
                  className="flex min-w-0 items-center gap-2 text-body-sm"
                >
                  <Badge tone={KIND[change.kind]?.tone}>
                    {KIND[change.kind]?.label}
                  </Badge>
                  <span className="min-w-0 truncate font-mono">
                    {change.name}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-text-tertiary">
                    {changedFieldNames(change.fields)}
                  </span>
                </li>
              ))}
              {rest > 0 && (
                <li className="text-body-sm text-text-tertiary">
                  그 밖에 {rest}개
                </li>
              )}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
