import { API_DATA_TYPES } from '@polaris/doc-model';
import { REF_LIST_TYPE } from '@polaris/schema';
import { CheckRow } from '@/editors/api-spec/components/CheckRow';
import { PickerPopover } from '@/editors/api-spec/components/PickerPopover';
import { SearchList } from '@/editors/api-spec/components/SearchList';
import { useApiSpec } from '@/editors/api-spec/hooks/api-spec-context';
import { typeLabel, type TypeValue } from '@/editors/api-spec/lib/type-label';
import { cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const OBJECT = 'object';
const SCHEMA_HINT = '공용 스키마';

export interface TypePickerProps {
  /** 필드 이름 */
  name: string;
  value: TypeValue;
  onChange: (patch: Partial<TypeValue>) => void;
  /** 매개변수는 기본 타입만 받는다 */
  basicOnly?: boolean;
}

/** 고르기 창 안: 자주 쓰는 타입 · 공용 스키마 · 직접 적기, 배열 · null 허용 */
function TypeOptions({
  name,
  value,
  onChange,
  basicOnly,
  onPicked,
}: TypePickerProps & { onPicked: () => void }) {
  const { spec } = useApiSpec();
  const schemas = basicOnly ? [] : spec.schemas;
  const isList = value.dataType === REF_LIST_TYPE;
  const pick = (picked: string) => {
    onChange(
      schemas.some(({ id }) => id === picked)
        ? { ref: picked, dataType: isList ? REF_LIST_TYPE : OBJECT }
        : { ref: null, dataType: picked },
    );
    onPicked();
  };
  return (
    <SearchList
      label={`${name} 타입 찾기`}
      placeholder={basicOnly ? '타입 찾기' : '타입 · 스키마 찾기'}
      options={[
        ...API_DATA_TYPES.map((type) => ({
          value: type,
          label: type,
          selected: value.ref === null && value.dataType === type,
        })),
        ...schemas.map((schema) => ({
          value: schema.id,
          label: schema.name,
          hint: SCHEMA_HINT,
          selected: value.ref === schema.id,
        })),
      ]}
      createLabel={(text) => `"${text}" 쓰기`}
      onPick={pick}
    >
      {value.ref !== null && (
        <CheckRow
          label="배열"
          checked={isList}
          onChange={(list) =>
            onChange({ dataType: list ? REF_LIST_TYPE : OBJECT })
          }
        />
      )}
      {!basicOnly && (
        <CheckRow
          label="null 허용"
          checked={value.nullable}
          onChange={(nullable) => onChange({ nullable })}
        />
      )}
    </SearchList>
  );
}

/** 타입 칸: 누르면 고르거나 `string[]`처럼 직접 적는다 */
export function TypePicker(props: TypePickerProps) {
  const { spec } = useApiSpec();
  const names = new Map(spec.schemas.map((schema) => [schema.id, schema.name]));
  const text = typeLabel(props.value, names);
  const label = `${props.name} 타입`;
  return (
    <PickerPopover
      label={label}
      trigger={(trigger) => (
        <button
          type="button"
          aria-label={`${label}: ${text}`}
          className={cx(
            '-mx-1 max-w-48 truncate rounded-sm px-1 font-mono hover:bg-surface-hover',
            FOCUS_RING,
          )}
          {...trigger}
        >
          {text || '–'}
        </button>
      )}
    >
      {(close) => <TypeOptions {...props} onPicked={close} />}
    </PickerPopover>
  );
}
