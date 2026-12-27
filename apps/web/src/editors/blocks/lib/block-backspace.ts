import {
  joinTextblockBackward,
  lift,
  setBlockType,
} from 'prosemirror-commands';
import type { ResolvedPos } from 'prosemirror-model';
import { liftListItem } from 'prosemirror-schema-list';
import {
  type Command,
  Selection,
  TextSelection,
  type Transaction,
} from 'prosemirror-state';
import { canJoin } from 'prosemirror-transform';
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

/** 문단 바로 앞이 목록이나 인용인지, 표 칸처럼 안쪽 문단도 같음 */
function afterWrapper($cursor: ResolvedPos): boolean {
  const nodes = blockNodesOf($cursor.doc.type.schema);
  const index = $cursor.index(-1);
  if ($cursor.parent.type !== nodes.paragraph || index === 0) {
    return false;
  }
  const before = $cursor.node(-1).child(index - 1).type;
  return (
    before === nodes.bullet_list ||
    before === nodes.ordered_list ||
    before === nodes.blockquote
  );
}

/** 가운데 문단이 합쳐져 맞닿은 같은 종류의 목록을 하나로 이음 */
function joinSameLists(tr: Transaction, pos: number): Transaction {
  const { nodeBefore, nodeAfter } = tr.doc.resolve(pos);
  return nodeBefore?.type === nodeAfter?.type && canJoin(tr.doc, pos)
    ? tr.join(pos)
    : tr;
}

/**
 * 목록이나 인용 바로 뒤 문단의 맨 앞 Backspace, 앞 블록의 마지막 글 끝으로 합침.
 * 기본 동작은 문단을 다시 목록 항목으로 감싸서 앞 항목으로 돌아갈 수 없음
 */
export const joinAfterWrapper: Command = (state, dispatch) => {
  const { selection } = state;
  const $cursor = selection instanceof TextSelection ? selection.$cursor : null;
  if (!$cursor || $cursor.parentOffset > 0 || !afterWrapper($cursor)) {
    return false;
  }
  const after = $cursor.after();
  const joined = joinTextblockBackward(
    state,
    dispatch && ((tr) => dispatch(joinSameLists(tr, tr.mapping.map(after)))),
  );
  if (joined) {
    return true;
  }
  // 마지막이 이미지처럼 글이 아니면 그 블록을 고르고, 빈 문단은 지움
  const before = $cursor.before();
  const { tr } = state;
  if ($cursor.parent.content.size === 0) {
    tr.delete(before, after);
  }
  const target = Selection.findFrom(tr.doc.resolve(before), -1);
  if (!target) {
    return false;
  }
  dispatch?.(tr.setSelection(target).scrollIntoView());
  return true;
};
