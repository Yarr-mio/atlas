import { STATUS_UPDATE_LINKS_MAX } from '@polaris/schema';
import { useState } from 'react';
import { useDevDocOptions } from '@/features/issues/detail/hooks/use-dev-doc-options';
import { keepForm } from '@/features/issues/lib/keep-form';
import type { IssuesParams } from '@/features/issues/lib/links';
import { Input, Popover } from '@/ui';
import { Checkbox } from '@/ui/Choice';
import { PickerTrigger } from '@/ui/PickerTrigger';

const LABEL = '관련 문서';
const HELP = '선택';
const SEARCH = '개발 문서 찾기';
const NONE = '없음';
const NO_RESULT = '고를 문서가 없습니다.';

export interface DocPickerProps {
  target: IssuesParams;
  /** 고른 개발 문서 id */
  value: readonly string[];
  onChange: (docIds: string[]) => void;
}

/** 이름으로 찾아 켜고 끄는 문서 목록. 한 기록에 넣을 수 있는 수를 채우면 더 고를 수 없다 */
function DocOptions({ target, value, onChange }: DocPickerProps) {
  const options = useDevDocOptions(target);
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const visible = options.filter(({ label }) =>
    label.toLowerCase().includes(needle),
  );
  const full = value.length >= STATUS_UPDATE_LINKS_MAX;
  return (
    <div className="flex w-72 flex-col gap-1 p-1">
      <Input
        aria-label={SEARCH}
        placeholder={SEARCH}
        value={query}
        onChange={(event) => setQuery(event.currentTarget.value)}
      />
      {visible.length === 0 && (
        <p className="px-2 py-1 text-body-sm text-text-tertiary">{NO_RESULT}</p>
      )}
      <div className="flex max-h-48 flex-col overflow-y-auto">
        {visible.map(({ value: id, label }) => {
          const picked = value.includes(id);
          return (
            <Checkbox
              key={id}
              checked={picked}
              disabled={full && !picked}
              onChange={() =>
                onChange(
                  picked ? value.filter((item) => item !== id) : [...value, id],
                )
              }
            >
              <span className="min-w-0 break-words">{label}</span>
            </Checkbox>
          );
        })}
      </div>
    </div>
  );
}

/** 인계 창(E05)의 관련 문서: 이 프로젝트 개발 문서를 찾아 여러 개 고른다 */
export function DocPicker(props: DocPickerProps) {
  const { target, value } = props;
  const names = useDevDocOptions(target)
    .filter((option) => value.includes(option.value))
    .map(({ label }) => label);
  const picked = names.length === 0 ? NONE : names.join(', ');
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span aria-hidden className="text-body-sm font-medium text-text">
        {LABEL}
      </span>
      <Popover
        role="dialog"
        label={LABEL}
        onKeyDown={keepForm}
        onOpen={(panel) => panel.querySelector('input')?.focus()}
        trigger={(trigger) => (
          <PickerTrigger
            className="w-full"
            empty={names.length === 0}
            aria-label={`${LABEL}: ${picked}`}
            {...trigger}
          >
            {picked}
          </PickerTrigger>
        )}
      >
        <DocOptions {...props} />
      </Popover>
      <p className="text-caption text-text-tertiary">{HELP}</p>
    </div>
  );
}
