import type { ItemChange } from '@polaris/schema';
import {
  ITEM_CHANGE_LABEL,
  ITEM_CHANGE_TONE,
} from '@/features/dev-docs/history/lib/item-changes';
import { changedFieldNames } from '@/shared/fixed-doc-field-names';
import { Badge } from '@/ui';

const ITEM_TEXT = '항목';
const UNNAMED = '이름 없음';

/** 고정 문서의 바뀐 항목 한 줄(CM-6): 이름 · 바뀐 칸 · 추가 / 변경 / 삭제 */
export function ItemChangeRow({ change }: { change: ItemChange }) {
  const fields = changedFieldNames(change.fields);
  return (
    <li className="grid grid-cols-[3.5rem_1fr_auto] items-center gap-2 text-body-sm">
      <span className="text-text-tertiary">{ITEM_TEXT}</span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-text-accent">
          {change.label === '' ? UNNAMED : change.label}
        </span>
        {fields !== '' && (
          <span className="text-caption text-text-tertiary">{fields}</span>
        )}
      </span>
      <Badge tone={ITEM_CHANGE_TONE[change.kind]}>
        {ITEM_CHANGE_LABEL[change.kind]}
      </Badge>
    </li>
  );
}
