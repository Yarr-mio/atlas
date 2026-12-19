import { type VersionChange, VersionChangeKind } from '@polaris/schema';
import { CompareFieldRow } from '@/features/versions/components/CompareFieldRow';
import {
  CHANGE_KIND_LABEL,
  changeName,
} from '@/features/versions/lib/compare-view';
import { Badge, type BadgeTone } from '@/ui';

const CHANGE_KIND_TONE: Readonly<Record<VersionChangeKind, BadgeTone>> = {
  added: 'success',
  updated: 'info',
  moved: 'warning',
  deleted: 'danger',
};

const MOVED_NOTE = '순서만 바뀌었습니다.';

/** 바뀐 항목 하나(C15-2): 변화 종류 · 코드 · 이름, 그 아래 바뀐 칸 */
export function CompareChangeCard({ change }: { change: VersionChange }) {
  const name = changeName(change);
  return (
    <li
      aria-label={`${CHANGE_KIND_LABEL[change.kind]} ${name}`}
      className="flex flex-col gap-3 rounded-card border border-border px-4 py-3"
    >
      <div className="flex items-center gap-2">
        <Badge tone={CHANGE_KIND_TONE[change.kind]} dot>
          {CHANGE_KIND_LABEL[change.kind]}
        </Badge>
        <span className="text-body font-semibold text-text">{name}</span>
      </div>
      {change.kind === VersionChangeKind.enum.moved ? (
        <p className="text-body-sm text-text-tertiary">{MOVED_NOTE}</p>
      ) : (
        change.fields.length > 0 && (
          <ul className="flex flex-col gap-2">
            {change.fields.map((field) => (
              <CompareFieldRow key={field.key} field={field} />
            ))}
          </ul>
        )
      )}
    </li>
  );
}
