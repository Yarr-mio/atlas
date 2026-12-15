import { lift, setBlockType } from 'prosemirror-commands';
import { liftListItem } from 'prosemirror-schema-list';
import { type Command, TextSelection } from 'prosemirror-state';
import { blockNodesOf } from '@/editors/blocks/lib/block-schema';

/** 감싼 블록(목록 항목 · 인용) 안의 글 블록은 깊이 2부터 */
const WRAPPED_DEPTH = 2;

/**
 * 블록 맨 앞 Backspace(PRD+6): 제목 · 코드 블록 → 문단, 목록 항목 → 목록에서 꺼냄, 인용 → 인용에서 꺼냄.
 * 빈 블록이든 글이 있든 같다(Notion 방식). 문단 등 그 밖은 false로 넘겨 앞 블록과 합친다
 */
export const resetBlockAtStart: Command = (state, dispatch) => {
  const { selection } = state;
  const $cursor = selection instanceof TextSelection ? selection.$cursor : null;
  if (!$cursor || $cursor.parentOffset > 0) {
    return false;
  }
  const nodes = blockNodesOf(state.schema);
  const block = $cursor.parent.type;
  if (block === nodes.heading || block === nodes.code_block) {
    return setBlockType(nodes.paragraph)(state, dispatch);
  }
  if ($cursor.depth < WRAPPED_DEPTH || $cursor.index(-1) > 0) {
    return false;
  }
  const wrapper = $cursor.node(-1).type;
  if (wrapper === nodes.list_item) {
    return liftListItem(nodes.list_item)(state, dispatch);
  }
  if (wrapper === nodes.blockquote) {
    return lift(state, dispatch);
  }
  return false;
};
