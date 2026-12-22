import {
  commentSegments,
  CommentSegmentType,
  mentionToken,
} from '@polaris/schema';
import { realignMentions } from '@/features/qa/lib/qa-tc-mention-align';

export interface QaTcMentionMember {
  userId: string;
  name: string;
  email: string;
}

export interface QaTcMentionRange {
  start: number;
  end: number;
  userId: string;
  storedName: string;
  name: string;
}

export interface QaTcMentionView {
  text: string;
  mentions: QaTcMentionRange[];
}

export interface QaTcMentionQuery {
  start: number;
  query: string;
}

export const QA_TC_MENTION_CLIPBOARD = 'application/x-polaris-qa-tc';

const MENTION_QUERY_MAX = 20;
const MENTION_CANDIDATES_MAX = 5;
const SPACE = /\s/;
const TOKEN_MARK = '](mention:';

export function hasQaTcMention(value: string): boolean {
  return (
    value.includes(TOKEN_MARK) &&
    commentSegments(value).some(
      (segment) => segment.type === CommentSegmentType.Mention,
    )
  );
}

function currentName(
  userId: string,
  storedName: string,
  members: readonly QaTcMentionMember[],
): string {
  return members.find((member) => member.userId === userId)?.name ?? storedName;
}

/** 저장 표기를 편집용 @이름과 멘션 위치로 변환 */
export function mentionView(
  stored: string,
  members: readonly QaTcMentionMember[] = [],
): QaTcMentionView {
  const mentions: QaTcMentionRange[] = [];
  let text = '';
  for (const segment of commentSegments(stored)) {
    if (segment.type === CommentSegmentType.Text) {
      text += segment.text;
      continue;
    }
    const name = currentName(segment.userId, segment.name, members);
    const start = text.length;
    text += `@${name}`;
    mentions.push({
      start,
      end: text.length,
      userId: segment.userId,
      storedName: segment.name,
      name,
    });
  }
  return { text, mentions };
}

/** 편집용 글과 멘션 위치를 저장 표기로 변환 */
export function encodeMentionView(view: QaTcMentionView): string {
  let stored = '';
  let cursor = 0;
  for (const mention of [...view.mentions].sort((a, b) => a.start - b.start)) {
    stored += view.text.slice(cursor, mention.start);
    stored += mentionToken(mention.storedName, mention.userId);
    cursor = mention.end;
  }
  return stored + view.text.slice(cursor);
}

export function mentionPlainText(
  stored: string,
  members: readonly QaTcMentionMember[] = [],
): string {
  return mentionView(stored, members).text;
}

function commonPrefix(before: string, after: string): number {
  const limit = Math.min(before.length, after.length);
  let index = 0;
  while (index < limit && before[index] === after[index]) {
    index += 1;
  }
  return index;
}

function commonSuffix(before: string, after: string, prefix: number): number {
  const limit = Math.min(before.length, after.length) - prefix;
  let count = 0;
  while (
    count < limit &&
    before[before.length - 1 - count] === after[after.length - 1 - count]
  ) {
    count += 1;
  }
  return count;
}

function movedMention(
  mention: QaTcMentionRange,
  change: { start: number; end: number; delta: number; insertion: boolean },
): QaTcMentionRange | null {
  if (mention.end <= change.start) {
    return mention;
  }
  if (
    mention.start >= change.end &&
    !(change.insertion && mention.start < change.start)
  ) {
    return {
      ...mention,
      start: mention.start + change.delta,
      end: mention.end + change.delta,
    };
  }
  return null;
}

/** 편집으로 바뀐 글에 맞춰 멘션 위치 유지, 멘션 안쪽 수정은 일반 글자로 변경 */
export function reviseMentionView(
  previous: QaTcMentionView,
  nextText: string,
): QaTcMentionView {
  const prefix = commonPrefix(previous.text, nextText);
  const suffix = commonSuffix(previous.text, nextText, prefix);
  const change = {
    start: prefix,
    end: previous.text.length - suffix,
    delta: nextText.length - previous.text.length,
    insertion: prefix === previous.text.length - suffix,
  };
  const mentions = previous.mentions.flatMap((mention) => {
    const moved = movedMention(mention, change);
    return moved ? [moved] : [];
  });
  if (
    mentions.length === previous.mentions.length ||
    change.start >= change.end
  ) {
    return { text: nextText, mentions };
  }
  return {
    text: nextText,
    mentions: realignMentions(previous, nextText, change.start, change.end),
  };
}

/** 줄 첫머리 또는 공백 뒤의 멘션 검색어 */
export function qaTcMentionQueryAt(
  text: string,
  caret: number,
): QaTcMentionQuery | null {
  const before = text.slice(0, caret);
  const start = before.lastIndexOf('@');
  if (start < 0) {
    return null;
  }
  const query = before.slice(start + 1);
  const prev = start === 0 ? '' : (before[start - 1] ?? '');
  if (
    (prev !== '' && !SPACE.test(prev)) ||
    SPACE.test(query) ||
    query.length > MENTION_QUERY_MAX
  ) {
    return null;
  }
  return { start, query };
}

export function qaTcMentionCandidates(
  members: readonly QaTcMentionMember[],
  query: string,
): QaTcMentionMember[] {
  const needle = query.toLowerCase();
  return members
    .filter(
      ({ name, email }) =>
        name.toLowerCase().includes(needle) ||
        email.toLowerCase().includes(needle),
    )
    .slice(0, MENTION_CANDIDATES_MAX);
}

function shiftMention(
  mention: QaTcMentionRange,
  delta: number,
): QaTcMentionRange {
  return { ...mention, start: mention.start + delta, end: mention.end + delta };
}

/** 선택 범위를 붙여넣은 저장 표기로 교체, 기존 멘션과 붙여넣은 멘션의 ID 유지 */
export function insertStoredMention(
  view: QaTcMentionView,
  range: { start: number; end: number },
  stored: string,
  members: readonly QaTcMentionMember[] = [],
): QaTcMentionView {
  const inserted = mentionView(stored, members);
  const text =
    view.text.slice(0, range.start) +
    inserted.text +
    view.text.slice(range.end);
  const delta = inserted.text.length - (range.end - range.start);
  const before = view.mentions.filter((mention) => mention.end <= range.start);
  const after = view.mentions
    .filter((mention) => mention.start >= range.end)
    .map((mention) => shiftMention(mention, delta));
  const added = inserted.mentions.map((mention) =>
    shiftMention(mention, range.start),
  );
  return {
    text,
    mentions: [...before, ...added, ...after].sort((a, b) => a.start - b.start),
  };
}

/** 선택 범위의 저장 표기 */
export function storedSelection(
  view: QaTcMentionView,
  start: number,
  end: number,
): string {
  return encodeMentionView({
    text: view.text.slice(start, end),
    mentions: view.mentions
      .filter((mention) => mention.start >= start && mention.end <= end)
      .map((mention) => shiftMention(mention, -start)),
  });
}

/** 멘션 검색어를 고른 팀원의 멘션으로 교체, 저장 상한을 넘으면 null */
export function pickMention(input: {
  view: QaTcMentionView;
  query: QaTcMentionQuery;
  caret: number;
  member: QaTcMentionMember;
  maxLength: number;
}): { view: QaTcMentionView; caret: number } | null {
  const { view, query, caret, member, maxLength } = input;
  const base = reviseMentionView(view, view.text);
  const inserted = `@${member.name} `;
  const text =
    view.text.slice(0, query.start) + inserted + view.text.slice(caret);
  const shifted = reviseMentionView(
    {
      text: view.text.slice(0, query.start) + view.text.slice(caret),
      mentions: base.mentions.flatMap((mention) => {
        if (mention.end <= query.start) {
          return [mention];
        }
        if (mention.start >= caret) {
          const delta = query.start - caret;
          return [
            {
              ...mention,
              start: mention.start + delta,
              end: mention.end + delta,
            },
          ];
        }
        return [];
      }),
    },
    text,
  );
  const mention: QaTcMentionRange = {
    start: query.start,
    end: query.start + member.name.length + 1,
    userId: member.userId,
    storedName: member.name,
    name: member.name,
  };
  const next = {
    text,
    mentions: [...shifted.mentions, mention].sort((a, b) => a.start - b.start),
  };
  if (encodeMentionView(next).length > maxLength) {
    return null;
  }
  return { view: next, caret: query.start + inserted.length };
}
