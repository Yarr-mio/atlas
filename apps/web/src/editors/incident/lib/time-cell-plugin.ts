import { PrdNodeType } from '@polaris/schema';
import type { ResolvedPos } from 'prosemirror-model';
import { type EditorState, Plugin, TextSelection } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import { afterDigits, digitsOf, fillDigits } from '@/shared/digit-mask';

const TIME_MASK = '00:00';
const TIME_DIGITS = digitsOf(TIME_MASK).length;
/** 이 이름의 머리글 아래 칸이 시각 칸 */
const TIME_HEADER = '시각';
const DIGIT_TYPED = /^\d+$/;
const TIME_ONLY = /^[\d:]*$/;
/** 칸 > 행 > 표 깊이 */
const ROW_UP = 1;
const TABLE_UP = 2;

/** 커서가 든 표 칸의 머리글, 머리글 행이나 표 밖이면 null */
function headerOf($pos: ResolvedPos): string | null {
  for (let depth = $pos.depth; depth > TABLE_UP; depth -= 1) {
    if ($pos.node(depth).type.name !== PrdNodeType.enum.table_cell) {
      continue;
    }
    const table = $pos.node(depth - TABLE_UP);
    const column = $pos.index(depth - ROW_UP);
    return $pos.index(depth - TABLE_UP) === 0
      ? null
      : (table.firstChild?.maybeChild(column)?.textContent.trim() ?? null);
  }
  return null;
}

/** 시각 칸 문단에 숫자를 넣은 결과, 시각이 아닌 글이 있으면 null */
function typedTime(state: EditorState, typed: string) {
  const { $from, $to } = state.selection;
  const { parent } = $from;
  if (!$from.sameParent($to) || headerOf($from) !== TIME_HEADER) {
    return null;
  }
  const text = parent.textContent;
  if (text.length !== parent.content.size) {
    return null;
  }
  const before = text.slice(0, $from.parentOffset) + typed;
  const next = before + text.slice($to.parentOffset);
  if (!TIME_ONLY.test(next)) {
    return null;
  }
  return {
    text: fillDigits(digitsOf(next).slice(0, TIME_DIGITS), TIME_MASK),
    caretDigits: digitsOf(before).length,
  };
}

function writeTime(view: EditorView, typed: string): boolean {
  const time = DIGIT_TYPED.test(typed) ? typedTime(view.state, typed) : null;
  if (!time) {
    return false;
  }
  const { tr, selection } = view.state;
  const start = selection.$from.start();
  tr.insertText(time.text, start, selection.$from.end());
  view.dispatch(
    tr
      .setSelection(
        TextSelection.create(
          tr.doc,
          start + afterDigits(time.text, time.caretDigits),
        ),
      )
      .scrollIntoView(),
  );
  return true;
}

/** `시각` 열에 숫자만 치거나 붙여넣어도 HH:MM으로 맞춤 */
export function timeCellPlugin(): Plugin {
  return new Plugin({
    props: {
      handleTextInput: (view, _from, _to, text) => writeTime(view, text),
      handlePaste: (view, event) =>
        writeTime(
          view,
          event.clipboardData?.getData('text/plain').trim() ?? '',
        ),
    },
  });
}
