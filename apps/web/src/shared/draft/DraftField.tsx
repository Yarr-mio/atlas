import { type DraftInput, useDraft } from '@/shared/draft/use-draft';
import { Input } from '@/ui';

export interface DraftFieldProps extends Omit<
  DraftInput,
  'onDone' | 'multiline'
> {
  label: string;
  /** 이름을 위에 보이지 않고 접근성 이름으로만 둔다(컬럼 표) */
  compact?: boolean;
  placeholder?: string;
}

/** 오른쪽 패널의 한 줄 칸. Enter · 다른 곳 누르기로 저장하고, 거부되면 칸 아래에 까닭을 보인다 */
export function DraftField({
  label,
  compact = false,
  placeholder,
  ...draft
}: DraftFieldProps) {
  const { error, field } = useDraft(draft);
  return (
    <Input
      {...(compact ? { 'aria-label': label } : { label })}
      {...(error ? { error } : {})}
      placeholder={placeholder}
      {...field}
    />
  );
}
