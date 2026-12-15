import { RotateCcw } from 'lucide-react';
import { type ChangeEvent, useId, useState } from 'react';
import { useThemeHex } from '@/editors/canvas/design-panel/hooks/theme-color';
import { IconButton, Input } from '@/ui';

/** 칸에 보이는 숫자 정밀도(소수 둘째 자리) */
const SHOWN_PRECISION = 100;

const shownNumber = (value: number) =>
  String(Math.round(value * SHOWN_PRECISION) / SHOWN_PRECISION);

export interface NumberFieldProps {
  label: string;
  value: number | undefined;
  suffix?: string;
  /** 바꾼 값. 비우면 null(기본으로) */
  onChange: (value: number | null) => void;
}

/**
 * 숫자 칸. 쓰는 동안은 친 글자 그대로 두고(예: "1."), 숫자가 되면 바로 쓴다.
 * 칸을 떠나 있으면 문서 값(팀원이 고친 값)을 소수 둘째 자리까지 보인다
 */
export function NumberField({
  label,
  value,
  suffix,
  onChange,
}: NumberFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = value === undefined ? '' : shownNumber(value);
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const text = event.target.value;
    setDraft(text);
    if (text.trim() === '') {
      onChange(null);
      return;
    }
    const parsed = Number(text);
    if (Number.isFinite(parsed)) {
      onChange(parsed);
    }
  };
  return (
    <Input
      label={label}
      inputMode="decimal"
      placeholder="기본"
      value={draft ?? shown}
      onFocus={() => setDraft(shown)}
      onBlur={() => setDraft(null)}
      onChange={handleChange}
      {...(suffix ? { suffix } : {})}
    />
  );
}

export interface ColorFieldProps {
  label: string;
  value: string | undefined;
  /** 고르지 않았을 때 보이는 테마 색 토큰(예: --color-surface) */
  themeToken: string;
  onChange: (value: string | null) => void;
}

/** 색 칸: 색 고르기 + 값. 고르지 않으면 "기본"(테마 색) */
export function ColorField({
  label,
  value,
  themeToken,
  onChange,
}: ColorFieldProps) {
  const id = useId();
  const fallback = useThemeHex(themeToken);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-body-sm font-medium text-text">
        {label}
      </label>
      <div className="flex h-9 items-center gap-2 rounded-control border border-border bg-surface px-2">
        <input
          id={id}
          type="color"
          value={value ?? fallback}
          onChange={(event) => onChange(event.target.value)}
          className="size-6 shrink-0 cursor-pointer rounded-sm border-0 bg-transparent p-0"
        />
        <span className="min-w-0 flex-1 truncate text-body-sm text-text-secondary uppercase">
          {value ?? '기본'}
        </span>
        {value !== undefined && (
          <IconButton
            variant="ghost"
            size="sm"
            label={`${label} 기본으로`}
            icon={<RotateCcw />}
            onClick={() => onChange(null)}
          />
        )}
      </div>
    </div>
  );
}
