import {
  type Extension,
  StateEffect,
  StateField,
  type Transaction,
} from '@codemirror/state';
import { EditorView, ViewPlugin, type ViewUpdate } from '@codemirror/view';
import { isSyncedChange } from '@/editors/markdown';
import {
  isSameList,
  type SpottedSecret,
} from '@/editors/secret-warning/lib/spotted-secret';
import {
  joined,
  moved,
  scanned,
  type SecretSpan,
  type Span,
  type WatchedText,
} from '@/editors/secret-warning/lib/text-spans';

/** 타이핑이 이만큼 멈춘 뒤에 본다 */
const SETTLE_MS = 800;

const setFound = StateEffect.define<readonly SecretSpan[]>();

const isMine = (transaction: Transaction): boolean =>
  transaction.docChanged && !isSyncedChange(transaction);

/** 내가 넣은 글의 자리. 팀원의 글과 ⌘Z로 돌아온 글은 넣지 않는다 */
function insertedByMe(transaction: Transaction): Span[] {
  const spans: Span[] = [];
  if (isMine(transaction)) {
    transaction.changes.iterChangedRanges((_fromA, _toA, from, to) => {
      if (from < to) {
        spans.push({ from, to });
      }
    });
  }
  return spans;
}

const watchedText = StateField.define<WatchedText>({
  create: () => ({ pending: [], found: [] }),
  update(value, transaction) {
    for (const effect of transaction.effects) {
      if (effect.is(setFound)) {
        return { pending: [], found: effect.value };
      }
    }
    if (!transaction.docChanged) {
      return value;
    }
    const { changes } = transaction;
    const move = <T extends Span>(spans: readonly T[]): T[] =>
      spans.flatMap((span) => moved(span, changes));
    const edited = value.found.filter(({ from, to }) =>
      changes.touchesRange(from, to),
    );
    return {
      pending: joined([
        ...move(value.pending),
        ...move(edited),
        ...insertedByMe(transaction),
      ]),
      found: move(value.found),
    };
  },
});

function reveal(view: EditorView, id: string): void {
  const span = view.state.field(watchedText).found.find((it) => it.id === id);
  if (span) {
    view.dispatch({
      selection: { anchor: span.from, head: span.to },
      effects: EditorView.scrollIntoView(span.from, { y: 'center' }),
    });
    view.focus();
  }
}

/**
 * 긴 글에서 내가 붙여넣거나 친 비밀을 찾아 알린다. 넣은 곳이 든 줄만 보고, 타이핑이 멈춘 뒤에 보며,
 * 한글을 조합하는 중에는 미룬다
 */
export function watchTextSecrets(
  report: (secrets: readonly SpottedSecret[]) => void,
): Extension {
  const watcher = ViewPlugin.define((view) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(scan, SETTLE_MS);
    };
    const scan = () => {
      timer = undefined;
      if (view.compositionStarted) {
        schedule();
        return;
      }
      const { doc } = view.state;
      const found = scanned(doc, view.state.field(watchedText));
      view.dispatch({ effects: setFound.of(found) });
    };
    return {
      update({ state, startState, transactions }: ViewUpdate) {
        const { pending, found } = state.field(watchedText);
        if (
          pending.length > 0 &&
          (timer === undefined || transactions.some(isMine))
        ) {
          schedule();
        }
        if (!isSameList(found, startState.field(watchedText).found)) {
          report(
            found.map(({ id, text }) => ({
              id,
              text,
              reveal: () => reveal(view, id),
            })),
          );
        }
      },
      destroy() {
        clearTimeout(timer);
        report([]);
      },
    };
  });
  return [watchedText, watcher];
}
