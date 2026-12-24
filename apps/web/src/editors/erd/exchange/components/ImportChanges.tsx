import { type ErdImportChange, ErdImportChangeKind } from '@polaris/doc-model';
import {
  CHANGE_KINDS,
  CHANGE_LABEL,
  CHANGE_TONE,
  fieldsText,
  ITEM_LABEL,
} from '@/editors/erd/exchange/lib/import-labels';
import { formatCount } from '@/shared/number-format';
import { Badge } from '@/ui';

/** 한 번에 그리는 추가 · 변경의 최대 줄 수. 넘는 수는 글자로 알린다. 삭제는 모두 그린다 */
const SHOWN_MAX = 300;
const DELETES_MISSING =
  '파일에 없는 테이블 · 컬럼 · 관계선은 지웁니다. 지울 항목을 맨 앞에 모두 보입니다.';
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

function ChangeRow({ change }: { change: ErdImportChange }) {
  return (
    <li className="flex items-center gap-2 border-b border-border-subtle px-3 py-1.5 last:border-b-0">
      <Badge tone={CHANGE_TONE[change.kind]}>{CHANGE_LABEL[change.kind]}</Badge>
      <span className="shrink-0 text-text-tertiary">
        {ITEM_LABEL[change.type]}
      </span>
      <span className="min-w-0 flex-1 truncate">{change.name}</span>
      <span className="shrink-0 text-caption text-text-secondary">
        {fieldsText(change)}
      </span>
    </li>
  );
}

const isDeleted = ({ kind }: ErdImportChange) =>
  kind === ErdImportChangeKind.Deleted;

/** 반영하면 바뀔 항목의 수와 목록(CM-9). 삭제가 맨 앞이다 */
export function ImportChanges({ changes }: ImportChangesProps) {
  if (changes.length === 0) {
    return <p className="text-body-sm text-text-secondary">{NO_CHANGE}</p>;
  }
  const deleted = changes.filter(isDeleted);
  const others = changes.filter((change) => !isDeleted(change));
  const hidden = others.length - SHOWN_MAX;
  return (
    <>
      <ChangeCounts changes={changes} />
      {deleted.length > 0 && (
        <p className="text-body-sm text-text-danger">{DELETES_MISSING}</p>
      )}
      <ul
        aria-label="바뀔 항목"
        className="max-h-72 overflow-auto rounded-control border border-border-subtle text-body-sm"
      >
        {[...deleted, ...others.slice(0, SHOWN_MAX)].map((change) => (
          <ChangeRow key={change.id} change={change} />
        ))}
        {hidden > 0 && (
          <li className="px-3 py-1.5 text-text-tertiary">
            그 밖에 {formatCount(hidden)}개를 더 추가하거나 바꿉니다
          </li>
        )}
      </ul>
    </>
  );
}
