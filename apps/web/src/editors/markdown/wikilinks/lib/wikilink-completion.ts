import {
  autocompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
} from '@codemirror/autocomplete';
import { type Extension, StateEffect, StateField } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import type {
  WikilinkSource,
  WikilinkSourceBox,
} from '@/editors/markdown/wikilinks/lib/wikilink-source';

const OPEN = '[[';
const CLOSE = ']]';
const TYPED = /\[\[[^[\]|#\n]*$/;
const VALID_FOR = /^[^[\]|#\n]*$/;
const CREATE_BOOST = -99;
export const CREATE_LABEL_PREFIX = '새 문서: ';

/** 새 문서를 만드는 동안 링크를 넣을 자리. 그 사이 편집에 따라 옮겨 간다 */
interface Pending {
  id: number;
  pos: number;
}

const addPending = StateEffect.define<Pending>();
const removePending = StateEffect.define<number>();

const pendingLinks = StateField.define<readonly Pending[]>({
  create: () => [],
  update(value, tr) {
    let next = tr.docChanged
      ? value.map((item) => ({ ...item, pos: tr.changes.mapPos(item.pos) }))
      : value;
    for (const effect of tr.effects) {
      if (effect.is(addPending)) {
        next = [...next, effect.value];
      } else if (effect.is(removePending)) {
        next = next.filter((item) => item.id !== effect.value);
      }
    }
    return next;
  },
});

let nextPendingId = 0;

interface CreateRequest {
  source: WikilinkSource;
  title: string;
  from: number;
  to: number;
}

function createAndLink(
  view: EditorView,
  { source, title, from, to }: CreateRequest,
): void {
  nextPendingId += 1;
  const id = nextPendingId;
  view.dispatch({
    changes: { from, to },
    effects: addPending.of({ id, pos: from }),
  });
  const finish = (name: string) => {
    const pending = view.state
      .field(pendingLinks)
      .find((item) => item.id === id);
    if (pending === undefined) {
      return;
    }
    view.dispatch({
      changes: { from: pending.pos, insert: `${name}${CLOSE}` },
      effects: removePending.of(id),
    });
  };
  source.create(title).then(finish, () => finish(title));
}

function completionSource(box: WikilinkSourceBox) {
  return (context: CompletionContext): CompletionResult | null => {
    const source = box.current;
    const typed = context.matchBefore(TYPED);
    if (source === null || typed === null) {
      return null;
    }
    const query = typed.text.slice(OPEN.length).trim();
    const options: Completion[] = source.names.map((name) => ({
      label: name,
      type: 'text',
      apply: `${name}${CLOSE}`,
    }));
    if (query !== '' && !source.names.includes(query)) {
      options.push({
        label: `${CREATE_LABEL_PREFIX}${query}`,
        type: 'keyword',
        boost: CREATE_BOOST,
        apply: (view, _completion, from, to) =>
          createAndLink(view, { source, title: query, from, to }),
      });
    }
    return {
      from: typed.from + OPEN.length,
      options,
      validFor: VALID_FOR,
    };
  };
}

/** `[[` 자동완성(I02): 같은 프로젝트 문서 · 고정 문서 이름, 없는 이름이면 새 문서 만들기 */
export function wikilinkCompletion(box: WikilinkSourceBox): Extension {
  return [
    pendingLinks,
    autocompletion({ override: [completionSource(box)], icons: false }),
  ];
}
