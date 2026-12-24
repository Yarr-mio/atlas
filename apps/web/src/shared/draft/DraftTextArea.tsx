import { type DraftInput, useDraft } from '@/shared/draft/use-draft';
import { TextArea } from '@/ui';

export interface DraftTextAreaProps extends Omit<
  DraftInput,
  'onDone' | 'multiline'
> {
  label: string;
}

/** 오른쪽 패널의 여러 줄 칸. 다른 곳을 누르면 저장하고, 거부되면 쓰던 글을 남기고 칸 아래에 까닭을 보인다 */
export function DraftTextArea({ label, ...draft }: DraftTextAreaProps) {
  const { error, field } = useDraft({ ...draft, multiline: true });
  return <TextArea label={label} {...(error ? { error } : {})} {...field} />;
}
