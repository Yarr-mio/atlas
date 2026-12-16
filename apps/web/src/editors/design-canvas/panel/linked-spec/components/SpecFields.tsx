import { Input } from '@/ui';

export interface SpecFactsProps<K extends string> {
  fields: readonly K[];
  labels: Readonly<Record<K, string>>;
  values: Readonly<Record<K, string>>;
}

/** 읽기 칸 목록(이름: 값). 빈 칸은 "—" */
export function SpecFacts<K extends string>({
  fields,
  labels,
  values,
}: SpecFactsProps<K>) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-body-sm">
      {fields.map((field) => (
        <div key={field} className="contents">
          <dt className="text-text-tertiary">{labels[field]}</dt>
          <dd className="break-words whitespace-pre-wrap text-text">
            {values[field] || '—'}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export interface SpecInputsProps<K extends string> extends SpecFactsProps<K> {
  /** 칸 이름 앞에 붙여 입력칸 접근 이름을 가른다(예: 인수 기준 1) */
  prefix?: string;
  autoFocusFirst?: boolean;
  onChange: (field: K, value: string) => void;
}

/** 칸마다 실시간으로 쓰는 입력칸 목록 */
export function SpecInputs<K extends string>({
  fields,
  labels,
  values,
  prefix,
  autoFocusFirst = false,
  onChange,
}: SpecInputsProps<K>) {
  return (
    <div className="flex flex-col gap-2">
      {fields.map((field, index) => (
        <Input
          key={field}
          label={prefix ? `${prefix} ${labels[field]}` : labels[field]}
          autoFocus={autoFocusFirst && index === 0}
          value={values[field]}
          onChange={(event) => onChange(field, event.target.value)}
        />
      ))}
    </div>
  );
}
