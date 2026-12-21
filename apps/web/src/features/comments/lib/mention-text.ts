import {
  CommentSegmentType,
  commentSegments,
  mentionToken,
} from '@polaris/schema';

/** 입력 중 고른 멘션. 입력 칸에는 `@이름`으로 보이고 보낼 때 표기로 바꾼다 */
export interface PickedMention {
  name: string;
  userId: string;
}

/** 멘션 후보로 보일 팀원 */
export interface MentionMember {
  userId: string;
  name: string;
  email: string;
}

/** `@` 뒤에 띄어쓰기 없이 이어 쓴 글. 이보다 길면 멘션이 아니다 */
const MENTION_QUERY_MAX = 20;
export const MENTION_CANDIDATES_MAX = 5;
const SPACE = /\s/;

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** 보낼 본문: 입력 칸에 남아 있는 `@이름`을 고른 사람의 멘션 표기로 바꾼다. 긴 이름부터 */
export function encodeMentions(
  text: string,
  picked: readonly PickedMention[],
): string {
  const byLength = [...picked].sort((a, b) => b.name.length - a.name.length);
  let encoded = text;
  for (const { name, userId } of byLength) {
    encoded = encoded.replace(
      new RegExp(`@${escapeRegExp(name)}(?![\\]\\w])`, 'g'),
      mentionToken(name, userId),
    );
  }
  return encoded.trim();
}

/** 고칠 본문: 멘션 표기를 `@이름`으로 바꾸고 고른 사람 목록을 함께 돌려준다 */
export function editableBody(body: string): {
  text: string;
  picked: PickedMention[];
} {
  const picked: PickedMention[] = [];
  const text = commentSegments(body)
    .map((segment) => {
      if (segment.type === CommentSegmentType.Text) {
        return segment.text;
      }
      picked.push({ name: segment.name, userId: segment.userId });
      return `@${segment.name}`;
    })
    .join('');
  return { text, picked };
}

export interface MentionQuery {
  /** `@` 자리 */
  start: number;
  query: string;
}

/** 커서 바로 앞의 `@검색어`. 줄 첫머리 · 띄어쓰기 뒤의 `@`만 */
export function mentionQueryAt(
  text: string,
  caret: number,
): MentionQuery | null {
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

/** `@검색어`를 `@이름 `으로 바꾼 글과 새 커서 자리 */
export function insertMention(
  text: string,
  at: MentionQuery,
  caret: number,
  name: string,
): { text: string; caret: number } {
  const inserted = `@${name} `;
  return {
    text: text.slice(0, at.start) + inserted + text.slice(caret),
    caret: at.start + inserted.length,
  };
}

/** 이름 · 메일에 검색어가 든 팀원(CM-3 · CM+2) */
export function mentionCandidates(
  members: readonly MentionMember[],
  query: string,
): MentionMember[] {
  const needle = query.toLowerCase();
  return members
    .filter(
      ({ name, email }) =>
        name.toLowerCase().includes(needle) ||
        email.toLowerCase().includes(needle),
    )
    .slice(0, MENTION_CANDIDATES_MAX);
}
