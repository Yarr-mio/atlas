import { useState, type KeyboardEvent } from 'react';
import {
  pickMention,
  qaTcMentionCandidates,
  qaTcMentionQueryAt,
  type QaTcMentionMember,
  type QaTcMentionQuery,
  type QaTcMentionView,
} from '@/features/qa/lib/qa-tc-mention';
import { isComposingKey } from '@/features/qa/lib/qa-tc-shortcuts';

const KEY = {
  down: 'ArrowDown',
  up: 'ArrowUp',
  enter: 'Enter',
  escape: 'Escape',
} as const;

function queryKey(query: QaTcMentionQuery | null): string | null {
  return query ? `${query.start}:${query.query}` : null;
}

interface ListOptions {
  enabled: boolean;
  members: readonly QaTcMentionMember[];
  requestMembers: () => void;
  maxLength: number;
  view: () => QaTcMentionView;
  write: (view: QaTcMentionView) => void;
}

function pickFromQuery(input: {
  options: ListOptions;
  query: QaTcMentionQuery | null;
  member: QaTcMentionMember;
  close: () => void;
}): number | undefined {
  const { options, query, member } = input;
  if (!query) {
    return undefined;
  }
  const picked = pickMention({
    view: options.view(),
    query,
    caret: query.start + query.query.length + 1,
    member,
    maxLength: options.maxLength,
  });
  input.close();
  if (picked) {
    options.write(picked.view);
  }
  return picked?.caret;
}

function listKeyAction(
  event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
  handlers: {
    count: number;
    setActive: (update: (index: number) => number) => void;
    pickActive: () => void;
    close: () => void;
  },
): (() => void) | null {
  const { count, setActive } = handlers;
  const actions: Partial<Record<string, () => void>> = {
    [KEY.down]: () => setActive((index) => (index + 1) % count),
    [KEY.up]: () => setActive((index) => (index - 1 + count) % count),
    [KEY.enter]: handlers.pickActive,
    [KEY.escape]: handlers.close,
  };
  const action = actions[event.key];
  if (!action) {
    return null;
  }
  event.preventDefault();
  event.stopPropagation();
  return action;
}

export function useQaTcMentionList(options: ListOptions) {
  const [query, setQuery] = useState<QaTcMentionQuery | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const candidates = query
    ? qaTcMentionCandidates(options.members, query.query)
    : [];
  const listOpen = options.enabled && query !== null && candidates.length > 0;

  const trackQuery = (text: string, caret: number) => {
    if (!options.enabled) {
      return;
    }
    const next = qaTcMentionQueryAt(text, caret);
    if (next) {
      options.requestMembers();
    }
    const key = queryKey(next);
    setDismissed(key === dismissed ? dismissed : null);
    setQuery(next && key === dismissed ? null : next);
    if (key !== queryKey(query)) {
      setActive(0);
    }
  };

  const pick = (member: QaTcMentionMember) =>
    pickFromQuery({ options, query, member, close: () => setQuery(null) });

  const onKeyDown = (
    event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
  ): (() => void) | null => {
    if (!listOpen || isComposingKey(event)) {
      return null;
    }
    const action = listKeyAction(event, {
      count: candidates.length,
      setActive,
      pickActive: () => {
        const member = candidates[active];
        const field = event.currentTarget;
        const caret = member ? pick(member) : undefined;
        if (caret !== undefined) {
          requestAnimationFrame(() => field.setSelectionRange(caret, caret));
        }
      },
      close: () => {
        setDismissed(queryKey(query));
        setQuery(null);
      },
    });
    return action;
  };

  return {
    query: options.enabled ? query : null,
    active,
    listOpen,
    pick,
    closeList: () => setQuery(null),
    trackQuery,
    onKeyDown,
  };
}
