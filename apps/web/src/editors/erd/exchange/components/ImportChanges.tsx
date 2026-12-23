import type { ErdImportChange } from '@polaris/doc-model';
import {
  CHANGE_KINDS,
  CHANGE_LABEL,
  CHANGE_TONE,
  fieldsText,
  ITEM_LABEL,
} from '@/editors/erd/exchange/lib/import-labels';
import { formatCount } from '@/shared/number-format';
import { Badge } from '@/ui';

/** 한 번에 그리는 최대 줄 수. 넘는 수는 글자로 알린다 */
const SHOWN_MAX = 300;
const NO_CHANGE = '지금 ERD와 같아 바뀔 것이 없습니다';

export interface ImportChangesProps {
  changes: readonly ErdImportChange[];
}

/** 추가 · 변경 · 삭제될 항목 수 */
function ChangeCounts({ changes }: ImportChangesProps) {
  return (
    <div className="flex gap-2">
      {CHANGE_KINDS.map((kind) => (
        <Badge key={kind} tone={CHANGE_TONE[kind]}>
          {CHANGE_LABEL[kind]}{' '}
          {formatCount(changes.filter((each) => each.kind === kind).length)}
        </Badge>
      ))}
    </div>
  );
}

/** 반영하면 바뀔 항목의 수와 목록(CM-9) */
export function ImportChanges({ changes }: ImportChangesProps) {
  if (changes.length === 0) {
    return <p className="text-body-sm text-text-secondary">{NO_CHANGE}</p>;
  }
  const hidden = changes.length - SHOWN_MAX;
  return (
    <>
      <ChangeCounts changes={changes} />
      <ul
        aria-label="바뀔 항목"
        className="max-h-72 overflow-auto rounded-control border border-border-subtle text-body-sm"
      >
        {changes.slice(0, SHOWN_MAX).map((change) => (
          <li
            key={change.id}
            className="flex items-center gap-2 border-b border-border-subtle px-3 py-1.5 last:border-b-0"
          >
            <Badge tone={CHANGE_TONE[change.kind]}>
              {CHANGE_LABEL[change.kind]}
            </Badge>
            <span className="shrink-0 text-text-tertiary">
              {ITEM_LABEL[change.type]}
            </span>
            <span className="min-w-0 flex-1 truncate">{change.name}</span>
            <span className="shrink-0 text-caption text-text-secondary">
              {fieldsText(change)}
            </span>
          </li>
        ))}
        {hidden > 0 && (
          <li className="px-3 py-1.5 text-text-tertiary">
            그 밖에 {formatCount(hidden)}개가 더 바뀝니다
          </li>
        )}
      </ul>
    </>
  );
}
