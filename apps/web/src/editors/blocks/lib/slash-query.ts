import type { EditorState } from 'prosemirror-state';
import { blockNodesOf } from '@/editors/blocks/lib/block-schema';

const SLASH = '/';

/** 새 줄에서 `/`로 시작해 커서가 줄 끝에 있으면 메뉴를 연다(PRD-6) */
export interface SlashQuery {
  /** `/` 뒤에 친 글자. 메뉴를 거른다 */
  query: string;
  /** 그 문단 안쪽 시작 위치 */
  from: number;
  /** 그 문단 안쪽 끝 위치(커서) */
  to: number;
  /** 글 뒤에서 연 메뉴, 맞는 항목이 없으면 메뉴를 그리지 않음 */
  inline?: true;
  /** `@`로 연 팀원 목록 */
  mention?: true;
}

/** 글자가 아닌 칸 자리 */
const LEAF = '\uFFFC';
/** 커서 앞의 공백 또는 칸 바로 뒤 `/`와 공백 없는 검색어 */
const INLINE_SLASH = /(?:^|[\s\uFFFC])\/([^\s\uFFFC]*)$/;

/** 커서 앞의 공백 또는 칸 바로 뒤 `@`와 공백 없는 이름 */
const MENTION = /(?:^|[\s\uFFFC])@([^\s\uFFFC]*)$/;

/** 커서 앞 글에서 여는 글자와 검색어 찾기 */
function inlineQueryOf(state: EditorState, pattern: RegExp): SlashQuery | null {
  const { empty, $from } = state.selection;
  if (!empty) {
    return null;
  }
  const before = $from.parent.textBetween(0, $from.parentOffset, null, LEAF);
  const query = pattern.exec(before)?.[1];
  return query === undefined
    ? null
    : {
        query,
        from: $from.pos - query.length - SLASH.length,
        to: $from.pos,
        inline: true,
      };
}

/** 글 중간의 `/`, 이름표 뒤에 칸을 넣는 문서용 */
function inlineSlashOf(state: EditorState): SlashQuery | null {
  return state.selection.$from.parent.type ===
    blockNodesOf(state.schema).paragraph
    ? inlineQueryOf(state, INLINE_SLASH)
    : null;
}

/** 글 어디서나 `@`, 코드 블록 제외 */
export function mentionQueryOf(state: EditorState): SlashQuery | null {
  const { parent } = state.selection.$from;
  const query =
    parent.isTextblock && !parent.type.spec.code
      ? inlineQueryOf(state, MENTION)
      : null;
  return query && { ...query, mention: true };
}

/** 줄 맨 앞의 `/`, inline이면 글 중간의 `/`도 */
export function slashQueryOf(
  state: EditorState,
  inline = false,
): SlashQuery | null {
  return lineSlashOf(state) ?? (inline ? inlineSlashOf(state) : null);
}

function lineSlashOf(state: EditorState): SlashQuery | null {
  const { selection } = state;
  if (!selection.empty) {
    return null;
  }
  const { $from } = selection;
  const text = $from.parent.textContent;
  if (
    $from.parent.type !== blockNodesOf(state.schema).paragraph ||
    !text.startsWith(SLASH) ||
    $from.parentOffset !== text.length
  ) {
    return null;
  }
  return {
    query: text.slice(SLASH.length),
    from: $from.start(),
    to: $from.pos,
  };
}
