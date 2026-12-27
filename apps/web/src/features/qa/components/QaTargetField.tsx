import type { LinkTarget } from '@polaris/schema';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { QaPickChip } from '@/features/qa/components/QaPickChip';
import { useQaTargetSearch } from '@/features/qa/hooks/use-qa-target-search';
import { targetLabel } from '@/features/qa/lib/create-refs';
import { Button, Input, Popover } from '@/ui';

const DELETED_SUFFIX = '(삭제됨)';

export interface QaTargetFieldProps {
  ws: string;
  projectKey: string;
  value: readonly LinkTarget[];
  onChange: (targets: LinkTarget[]) => void;
}

function sameTarget(left: LinkTarget, right: LinkTarget): boolean {
  return left.documentId === right.documentId && left.itemKey === right.itemKey;
}

function chipLabel(target: LinkTarget): string {
  const label = targetLabel(target);
  return target.deleted ? `${label} ${DELETED_SUFFIX}` : label;
}

function TargetOptions({
  items,
  value,
  onChange,
}: {
  items: readonly LinkTarget[];
  value: readonly LinkTarget[];
  onChange: (targets: LinkTarget[]) => void;
}) {
  return items.map((item) => (
    <button
      key={`${item.documentId}:${item.itemKey}`}
      type="button"
      role="option"
      className="flex h-8 w-full items-center rounded-sm px-2 text-left text-body-sm outline-none hover:bg-surface-hover"
      onClick={() => onChange([...value, item])}
    >
      {targetLabel(item)}
    </button>
  ));
}

function TargetPopover({
  ws,
  projectKey,
  value,
  onChange,
}: QaTargetFieldProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const search = useQaTargetSearch({
    ws,
    projectKey,
    q: query,
    kind: null,
    enabled: open,
  });
  const items = (search.data?.items ?? []).filter(
    (item) =>
      !item.deleted && !value.some((picked) => sameTarget(picked, item)),
  );
  return (
    <Popover
      role="listbox"
      label="테스트 대상"
      onOpen={() => {
        setOpen(true);
        setQuery('');
      }}
      trigger={(props) => (
        <Button
          variant="secondary"
          size="sm"
          aria-label="테스트 대상 추가"
          {...props}
        >
          <Plus aria-hidden />
          추가
        </Button>
      )}
    >
      <div className="flex w-64 flex-col gap-1 p-1">
        <Input
          aria-label="이름이나 코드 검색"
          placeholder="이름이나 코드 검색"
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
        />
        <TargetOptions items={items} value={value} onChange={onChange} />
      </div>
    </Popover>
  );
}

/** L02 테스트 대상이며 기획 항목을 고름 */
export function QaTargetField(props: QaTargetFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-body-sm font-medium text-text">테스트 대상</span>
      <div className="flex flex-wrap items-center gap-2">
        {props.value.map((target) => (
          <QaPickChip
            key={`${target.documentId}:${target.itemKey}`}
            label={chipLabel(target)}
            removeLabel={`${targetLabel(target)} 대상에서 빼기`}
            onRemove={() =>
              props.onChange(
                props.value.filter((item) => !sameTarget(item, target)),
              )
            }
          />
        ))}
        <TargetPopover {...props} />
      </div>
    </div>
  );
}
