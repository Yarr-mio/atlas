import { useRef } from 'react';
import { MentionList } from '@/features/comments/components/MentionList';
import {
  type MentionInitial,
  useMentionInput,
} from '@/features/comments/hooks/use-mention-input';
import type { MentionMember } from '@/features/comments/lib/mention-text';
import { Button, cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

export const COMPOSER_LABEL = '댓글 입력';
const PLACEHOLDER = '댓글 또는 @멘션';
const SEND = '보내기';

export interface CommentComposerProps {
  members: readonly MentionMember[];
  busy: boolean;
  /** 고칠 때의 처음 글 */
  initial?: MentionInitial;
  submitLabel?: string;
  /** Enter로 보낸다(캔버스 핀의 "댓글 추가", CM-1b). Shift+Enter는 줄바꿈 */
  enterSends?: boolean;
  onSubmit: (body: string) => Promise<boolean>;
  onCancel?: () => void;
}

/** 댓글 입력(CM-3): 글 + `@` 멘션 후보(팀원, ↑↓ · Enter로 고름). ⌘Enter로도 보낸다 */
export function CommentComposer({
  members,
  busy,
  initial,
  submitLabel = SEND,
  enterSends = false,
  onSubmit,
  onCancel,
}: CommentComposerProps) {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const input = useMentionInput(inputRef, members, initial, enterSends);
  const submit = async () => {
    const body = input.body();
    if (body !== '' && !busy && (await onSubmit(body))) {
      input.reset();
    }
  };
  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <textarea
          ref={inputRef}
          aria-label={COMPOSER_LABEL}
          placeholder={PLACEHOLDER}
          value={input.text}
          rows={2}
          onChange={(event) =>
            input.track(event.target.value, event.target.selectionStart)
          }
          onKeyDown={(event) => input.onKeyDown(event, () => void submit())}
          className={cx(
            'w-full resize-none rounded-control border border-border bg-surface px-3 py-2 text-body-sm text-text placeholder:text-text-placeholder focus:border-border-accent',
            FOCUS_RING,
          )}
        />
        {input.candidates.length > 0 && (
          <MentionList
            members={input.candidates}
            active={input.active}
            onPick={input.pick}
          />
        )}
      </div>
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button variant="ghost" size="sm" onClick={onCancel}>
            취소
          </Button>
        )}
        <Button
          size="sm"
          disabled={busy || input.text.trim() === ''}
          onClick={() => void submit()}
        >
          {submitLabel}
        </Button>
      </div>
    </div>
  );
}
