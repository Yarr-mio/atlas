import { FIXED_DOC_TEXT_MAX } from '@polaris/schema';
import { cx } from '@/ui';

export interface TextCellProps {
  label: string;
  value: string;
  onChange: (text: string) => void;
  placeholder?: string;
  maxLength?: number;
  className?: string;
}

/** 자유 글 칸(요약 · 설명 · 메시지): 글자에 맞춰 높이가 늘고, 입력은 바로 문서에 들어가 ⌘Z로 되돌린다 */
export function TextCell({
  label,
  value,
  onChange,
  placeholder,
  maxLength = FIXED_DOC_TEXT_MAX,
  className,
}: TextCellProps) {
  return (
    <textarea
      aria-label={label}
      rows={1}
      maxLength={maxLength}
      placeholder={placeholder}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={cx(
        '-mx-1 block field-sizing-content w-[calc(100%+--spacing(2))] resize-none rounded-sm bg-transparent px-1 outline-none placeholder:text-text-placeholder hover:bg-surface-hover focus:bg-surface focus:shadow-focus',
        className,
      )}
    />
  );
}
