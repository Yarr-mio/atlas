import { useLayoutEffect, useRef, useState } from 'react';
import { useQaTcMentionContext } from '@/features/qa/hooks/qa-tc-mention-context';
import { useQaTcMentionList } from '@/features/qa/hooks/use-qa-tc-mention-list';
import {
  encodeMentionView,
  insertStoredMention,
  mentionView,
  reviseMentionView,
  type QaTcMentionMember,
  type QaTcMentionView,
} from '@/features/qa/lib/qa-tc-mention';

interface MentionDraft {
  stored: string;
  view: QaTcMentionView;
  composing: boolean;
  compositionStart: string;
}

interface InputOptions {
  remote: string;
  onWrite: (value: string) => void;
  maxLength: number;
  enabled: boolean;
}

function draftOf(
  stored: string,
  members: readonly QaTcMentionMember[],
): MentionDraft {
  const view = mentionView(stored, members);
  return { stored, view, composing: false, compositionStart: view.text };
}

function useDraftSync(
  options: InputOptions,
  members: readonly QaTcMentionMember[],
) {
  const { remote, onWrite, maxLength, enabled } = options;
  const [draft, setDraft] = useState(() => draftOf(remote, members));
  const draftRef = useRef(draft);
  const remoteRef = useRef(remote);
  const writeRef = useRef(onWrite);

  useLayoutEffect(() => {
    remoteRef.current = remote;
    writeRef.current = onWrite;
  });

  const update = (next: MentionDraft) => {
    draftRef.current = next;
    setDraft(next);
  };

  // remoteRef와 같은 순간에 맞춘다. 늦으면 그 사이 blur가 앞 값을 되쓴다(실행 취소한 값이 되살아남)
  useLayoutEffect(() => {
    const current = draftRef.current;
    const next = draftOf(remote, members);
    const changed =
      next.stored !== current.stored || next.view.text !== current.view.text;
    if (!current.composing && changed) {
      update(next);
    }
  }, [remote, members]);

  const writeView = (view: QaTcMentionView, composing: boolean): boolean => {
    const stored = enabled ? encodeMentionView(view) : view.text;
    if (stored.length > maxLength) {
      update({ ...draftRef.current });
      return false;
    }
    update({ ...draftRef.current, stored, view, composing });
    if (!composing && stored !== remoteRef.current) {
      writeRef.current(stored);
    }
    return true;
  };

  const editedView = (text: string) =>
    enabled
      ? reviseMentionView(draftRef.current.view, text)
      : { text, mentions: [] };

  return {
    draft,
    draftRef,
    remoteRef,
    writeRef,
    update,
    writeView,
    editedView,
  };
}

function replacementView(
  sync: ReturnType<typeof useDraftSync>,
  input: {
    enabled: boolean;
    members: readonly QaTcMentionMember[];
    range: { start: number; end: number };
    stored: string;
  },
): QaTcMentionView {
  const view = sync.draftRef.current.view;
  if (input.enabled) {
    return insertStoredMention(view, input.range, input.stored, input.members);
  }
  const { start, end } = input.range;
  return sync.editedView(
    view.text.slice(0, start) +
      mentionView(input.stored, input.members).text +
      view.text.slice(end),
  );
}

export function useQaTcMentionInput(options: InputOptions) {
  const { maxLength, enabled } = options;
  const { members, requestMembers } = useQaTcMentionContext();
  const sync = useDraftSync(options, members);
  const { draft, draftRef, remoteRef, writeRef, update, writeView } = sync;
  const list = useQaTcMentionList({
    enabled,
    members,
    requestMembers,
    maxLength,
    view: () => draftRef.current.view,
    write: (view) => writeView(view, false),
  });

  return {
    ...list,
    view: enabled ? draft.view : mentionView(draft.stored, members),
    stored: draft.stored,
    change: (text: string) =>
      writeView(sync.editedView(text), draftRef.current.composing),
    replace: (range: { start: number; end: number }, stored: string) =>
      writeView(
        replacementView(sync, { enabled, members, range, stored }),
        false,
      ),
    compositionStart: () =>
      update({
        ...draftRef.current,
        composing: true,
        compositionStart: draftRef.current.view.text,
      }),
    compositionEnd: (text: string) => {
      if (text === draftRef.current.compositionStart) {
        update(draftOf(remoteRef.current, members));
        return;
      }
      writeView(sync.editedView(text), false);
    },
    blur: () => {
      list.closeList();
      const current = draftRef.current;
      const changed = current.stored !== remoteRef.current;
      if (!current.composing && changed && current.stored.length <= maxLength) {
        writeRef.current(current.stored);
      }
    },
  };
}
