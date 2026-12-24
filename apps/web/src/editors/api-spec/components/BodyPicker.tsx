import { ChevronDown } from 'lucide-react';
import { CheckRow } from '@/editors/api-spec/components/CheckRow';
import { PickerPopover } from '@/editors/api-spec/components/PickerPopover';
import { SearchList } from '@/editors/api-spec/components/SearchList';
import { useApiSpec } from '@/editors/api-spec/hooks/api-spec-context';
import { cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

/** 공용 스키마 대신 그 자리에 필드를 적는다 */
const INLINE = '';

export interface BodyValue {
  readonly schema: string | null;
  readonly list: boolean;
}

export interface BodyPickerProps {
  /** `요청 본문` · `201 응답 본문` */
  label: string;
  value: BodyValue;
  onChange: (patch: Partial<BodyValue>) => void;
}

/** 본문 고르기: 공용 스키마 하나 또는 직접 적기, 배열 여부 */
export function BodyPicker({ label, value, onChange }: BodyPickerProps) {
  const { spec } = useApiSpec();
  return (
    <PickerPopover
      label={label}
      trigger={(props) => (
        <button
          type="button"
          aria-label={`${label} 고르기`}
          title={`${label} 고르기`}
          className={cx(
            'inline-flex size-5 items-center justify-center rounded-sm text-icon hover:bg-surface-hover [&_svg]:size-3.5',
            FOCUS_RING,
          )}
          {...props}
        >
          <ChevronDown aria-hidden />
        </button>
      )}
    >
      {(close) => (
        <SearchList
          label={`${label} 찾기`}
          placeholder="공용 스키마 찾기"
          options={[
            {
              value: INLINE,
              label: '직접 적기',
              selected: value.schema === null,
            },
            ...spec.schemas.map(({ id, name, description }) => ({
              value: id,
              label: name,
              hint: description,
              selected: value.schema === id,
            })),
          ]}
          onPick={(picked) => {
            onChange({ schema: picked === INLINE ? null : picked });
            close();
          }}
        >
          <CheckRow
            label="배열"
            checked={value.list}
            onChange={(list) => onChange({ list })}
          />
        </SearchList>
      )}
    </PickerPopover>
  );
}
