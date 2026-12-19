import type { VersionChange } from '@polaris/schema';
import { CompareChangeCard } from '@/features/versions/components/CompareChangeCard';
import {
  type CompareFilter,
  groupChanges,
} from '@/features/versions/lib/compare-view';
import { ANCHOR_KIND_LABEL } from '@/editors/links';

const NO_CHANGES = '바뀐 곳이 없습니다.';

/** 바뀐 곳만(C15-2): anchor 종류별 무리, 무리마다 바뀐 항목 카드 */
export function CompareChanges({
  changes,
  filter,
}: {
  changes: readonly VersionChange[];
  filter: CompareFilter;
}) {
  const groups = groupChanges(changes, filter);
  if (groups.length === 0) {
    return (
      <p className="py-8 text-center text-body-sm text-text-tertiary">
        {NO_CHANGES}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-5">
      {groups.map((group) => {
        const title = ANCHOR_KIND_LABEL[group.anchorKind];
        return (
          <section
            key={group.anchorKind}
            aria-label={title}
            className="flex flex-col gap-2"
          >
            <h3 className="text-body-sm font-semibold text-text">
              {title}{' '}
              <span className="text-text-tertiary">{group.changes.length}</span>
            </h3>
            <ul className="flex flex-col gap-2">
              {group.changes.map((change) => (
                <CompareChangeCard key={change.itemKey} change={change} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
