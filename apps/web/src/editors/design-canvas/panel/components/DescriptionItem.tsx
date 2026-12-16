import { pinLabel, type ScreenDescriptionView } from '@polaris/doc-model';
import { MoreHorizontal } from 'lucide-react';
import { useDescriptionsContext } from '@/editors/design-canvas/descriptions';
import { DescriptionForm } from '@/editors/design-canvas/panel/components/DescriptionForm';
import { useDescriptionWriter } from '@/editors/design-canvas/panel/hooks/use-description-writer';
import { cx, IconButton, Menu, MenuItem } from '@/ui';

export interface DescriptionItemProps {
  description: ScreenDescriptionView;
}

/** 번호 핀과 같은 파란 원(요소 디스크립션만) */
function PinBadge({ number }: { number: number }) {
  return (
    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-accent text-tiny font-semibold text-text-inverse">
      {pinLabel(number)}
    </span>
  );
}

/** 디스크립션 옵션(DS-3 · DS-4): 캔버스에서 보기(핀이 있을 때) · 설명 편집 · 설명 삭제 */
function DescriptionMenu({ description }: DescriptionItemProps) {
  const { show, setEditing } = useDescriptionsContext();
  const writer = useDescriptionWriter();
  return (
    <Menu
      label="디스크립션 옵션"
      trigger={(props) => (
        <IconButton
          label="디스크립션 옵션"
          size="sm"
          variant="ghost"
          icon={<MoreHorizontal />}
          {...props}
        />
      )}
    >
      {description.number !== null && (
        <MenuItem onSelect={() => show(description)}>캔버스에서 보기</MenuItem>
      )}
      <MenuItem onSelect={() => setEditing(description.id)}>설명 편집</MenuItem>
      <MenuItem tone="danger" onSelect={() => writer.remove(description.id)}>
        설명 삭제
      </MenuItem>
    </Menu>
  );
}

/** 패널 디스크립션 한 줄: 번호 · 제목 · 내용 · 옵션. `설명 편집`이면 그 자리에서 입력칸으로 바뀐다 */
export function DescriptionItem({ description }: DescriptionItemProps) {
  const { active, editing, setEditing } = useDescriptionsContext();
  const writer = useDescriptionWriter();
  const label =
    description.number === null
      ? '화면 디스크립션'
      : `디스크립션 ${pinLabel(description.number)}`;
  if (editing === description.id) {
    return (
      <li aria-label={label}>
        <DescriptionForm
          initial={description}
          submitLabel="저장"
          allowEmpty
          autoFocus
          onSubmit={(text) => {
            writer.update(description.id, text);
            setEditing(null);
          }}
          onCancel={() => setEditing(null)}
        />
      </li>
    );
  }
  return (
    <li
      aria-label={label}
      aria-current={active === description.id || undefined}
      className={cx(
        '-mx-2 flex items-start gap-2 rounded-control px-2 py-1.5',
        active === description.id && 'bg-accent-subtle',
      )}
    >
      {description.number !== null && <PinBadge number={description.number} />}
      <div className="min-w-0 flex-1">
        <p
          className={cx(
            'text-body-sm font-semibold break-words',
            description.title ? 'text-text' : 'text-text-tertiary',
          )}
        >
          {description.title || '제목 없음'}
        </p>
        {description.body && (
          <p className="text-body-sm break-words whitespace-pre-wrap text-text-secondary">
            {description.body}
          </p>
        )}
      </div>
      <DescriptionMenu description={description} />
    </li>
  );
}
