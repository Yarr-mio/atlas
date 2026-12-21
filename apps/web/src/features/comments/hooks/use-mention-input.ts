import { type KeyboardEvent, type RefObject, useState } from 'react';
import { handleMentionKey } from '@/features/comments/lib/mention-keys';
import {
  encodeMentions,
  insertMention,
  type MentionMember,
  mentionCandidates,
  type MentionQuery,
  mentionQueryAt,
  type PickedMention,
} from '@/features/comments/lib/mention-text';

export interface MentionInitial {
  text: string;
  picked: PickedMention[];
}

/** 댓글 입력 칸 상태(CM-3 · CM+2): 글 · 고른 멘션 · 커서 앞 `@검색어`의 후보와 그중 고른 줄 */
export function useMentionInput(
  inputRef: RefObject<HTMLTextAreaElement | null>,
  members: readonly MentionMember[],
  initial?: MentionInitial,
) {
  const [text, setText] = useState(initial?.text ?? '');
  const [picked, setPicked] = useState<PickedMention[]>(initial?.picked ?? []);
  const [query, setQuery] = useState<MentionQuery | null>(null);
  const [active, setActive] = useState(0);
  const candidates = query ? mentionCandidates(members, query.query) : [];

  const pick = (member: MentionMember) => {
    const input = inputRef.current;
    if (!input || !query) {
      return;
    }
    const next = insertMention(text, query, input.selectionStart, member.name);
    setText(next.text);
    setPicked((list) => [
      ...list,
      { name: member.name, userId: member.userId },
    ]);
    setQuery(null);
    requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(next.caret, next.caret);
    });
  };

  const onKeyDown = (
    event: KeyboardEvent<HTMLTextAreaElement>,
    submit: () => void,
  ) => {
    const member = candidates[active];
    handleMentionKey(event, candidates.length, {
      move: (step) =>
        setActive(
          (index) => (index + step + candidates.length) % candidates.length,
        ),
      pick: () => member && pick(member),
      close: () => setQuery(null),
      submit,
    });
  };

  return {
    text,
    candidates,
    active,
    pick,
    onKeyDown,
    track: (value: string, caret: number) => {
      setText(value);
      setQuery(mentionQueryAt(value, caret));
      setActive(0);
    },
    body: () => encodeMentions(text, picked),
    reset: () => {
      setText('');
      setPicked([]);
    },
  };
}
