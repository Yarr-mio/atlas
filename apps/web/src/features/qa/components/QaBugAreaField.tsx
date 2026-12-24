import { QA_BUG_FEATURE_MAX } from '@polaris/schema';
import { useState } from 'react';
import { Button, Input, Select } from '@/ui';

const LABEL = '기능 영역';
const DIRECT = '__direct__';

/** IA 항목에서 고르거나 직접 입력, 고를 항목이 없으면 바로 입력 칸 */
export function QaBugAreaField({
  value,
  items,
  ready,
  onChange,
}: {
  value: string;
  items: readonly string[];
  /** 항목 조회가 끝났는지, 실패도 포함 */
  ready: boolean;
  onChange: (value: string) => void;
}) {
  const [direct, setDirect] = useState(false);
  const empty = ready && items.length === 0;
  if (direct || empty) {
    return (
      <div className="flex items-end gap-1">
        <Input
          label={LABEL}
          className="w-44"
          placeholder="예: 로그인"
          maxLength={QA_BUG_FEATURE_MAX}
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
        />
        {!empty && (
          <Button
            variant="ghost"
            onClick={() => {
              setDirect(false);
              onChange('');
            }}
          >
            목록에서 선택
          </Button>
        )}
      </div>
    );
  }
  return (
    <Select
      label={LABEL}
      className="w-fit"
      value={value}
      placeholder="선택"
      options={[...new Set([value, ...items].filter((item) => item !== ''))]
        .map((item) => ({ value: item, label: item }))
        .concat({ value: DIRECT, label: '직접 입력' })}
      onChange={(next) => {
        if (next === DIRECT) {
          setDirect(true);
          onChange('');
          return;
        }
        onChange(next);
      }}
    />
  );
}
