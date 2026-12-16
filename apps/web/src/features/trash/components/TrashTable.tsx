import type { TrashItem } from '@polaris/schema';
import { KindIcon } from '@/features/trash/components/KindIcon';
import { KIND_LABEL, purgeLabel } from '@/features/trash/lib/format';
import { relativeTimeLabel } from '@/shared/time';
import { Button } from '@/ui';

/** 이름 열이 남는 폭을 갖고, 동작 열은 자동 삭제 바로 뒤에 붙는다(F10) */
const COLUMNS = [
  { label: '이름', width: undefined },
  { label: '종류', width: 'w-32.5' },
  { label: '삭제한 사람', width: 'w-27.5' },
  { label: '삭제 시각', width: 'w-25' },
  { label: '자동 삭제', width: 'w-25' },
  { label: '', width: 'w-50' },
];
const UNKNOWN_ACTOR = '—';

interface RowActions {
  now: Date;
  canPurge: boolean;
  busy: boolean;
  onRestore: (item: TrashItem) => void;
  onPurge: (item: TrashItem) => void;
}

export interface TrashTableProps extends RowActions {
  items: TrashItem[];
}

function TrashRow({
  item,
  now,
  canPurge,
  busy,
  onRestore,
  onPurge,
}: RowActions & { item: TrashItem }) {
  return (
    <tr>
      <td className="font-semibold text-text">{item.label}</td>
      <td className="text-text-secondary">
        <span className="flex items-center gap-1.5 [&_svg]:size-4 [&_svg]:text-icon">
          <KindIcon kind={item.kind} />
          {KIND_LABEL[item.kind]}
        </span>
      </td>
      <td className="text-text-secondary">
        {item.deletedByName ?? UNKNOWN_ACTOR}
      </td>
      <td className="text-text-secondary">
        {relativeTimeLabel(item.deletedAt, now)}
      </td>
      <td className="text-text-secondary">{purgeLabel(item.purgeAt, now)}</td>
      <td>
        <span className="flex gap-2">
          <Button
            variant="ghost"
            size="sm"
            disabled={busy}
            aria-label={`${item.label} 복원`}
            onClick={() => onRestore(item)}
          >
            복원
          </Button>
          {canPurge && (
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              aria-label={`${item.label} 영구 삭제`}
              onClick={() => onPurge(item)}
            >
              영구 삭제
            </Button>
          )}
        </span>
      </td>
    </tr>
  );
}

/** F10 휴지통 표 */
export function TrashTable({ items, ...actions }: TrashTableProps) {
  return (
    <div className="overflow-hidden rounded-card border border-border bg-surface">
      <table aria-label="휴지통" className="w-full text-left text-body-sm">
        <colgroup>
          {COLUMNS.map((column, index) => (
            <col key={index} className={column.width} />
          ))}
        </colgroup>
        <thead className="border-b border-border-subtle bg-surface-subtle text-caption text-text-tertiary">
          <tr>
            {COLUMNS.map((column, index) => (
              <th key={index} className="px-4 py-2.5 font-normal">
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&_td]:px-4 [&_td]:py-3 [&_tr]:border-b [&_tr]:border-border-subtle [&_tr:last-child]:border-b-0">
          {items.map((item) => (
            <TrashRow key={item.id} item={item} {...actions} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
