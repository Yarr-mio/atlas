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
}

export function slashQueryOf(state: EditorState): SlashQuery | null {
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
