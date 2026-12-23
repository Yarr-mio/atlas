import {
  autocompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
  type CompletionSection,
  completionKeymap,
} from '@codemirror/autocomplete';
import {
  type Extension,
  Prec,
  StateEffect,
  StateField,
} from '@codemirror/state';
import { type Command, type EditorView, keymap } from '@codemirror/view';
import type {
  WikilinkSource,
  WikilinkSourceBox,
} from '@/editors/markdown/wikilinks/lib/wikilink-source';

const OPEN = '[[';
const CLOSE = ']]';
const TYPED = /\[\[[^[\]|#\n]*$/;
/** 자동완성 행 종류. `cm-completionIcon-<종류>` 아이콘 class가 된다 */
export const WikilinkOptionType = {
  Doc: 'wikilink-doc',
  Create: 'wikilink-create',
} as const;

/** I02: 머리 "문서 연결" → 문서들 → 구분선 → `＋ 새 문서 "…" 만들기` */
const DOCS_SECTION: CompletionSection = { name: '문서 연결', rank: 0 };
const CREATE_SECTION: CompletionSection = {
  name: '새 문서',
  rank: 1,
  header: () => {
    const separator = document.createElement('completion-section');
    separator.className = 'cm-wikilink-separator';
    separator.setAttribute('aria-hidden', 'true');
    return separator;
  },
};

export function createLabel(title: string): string {
  return `새 문서 "${title}" 만들기`;
}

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
  create: NonNullable<WikilinkSource['create']>;
  title: string;
  from: number;
  to: number;
}

function createAndLink(
  view: EditorView,
  { create, title, from, to }: CreateRequest,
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
  create(title).then(finish, () => finish(title));
}

function completionSource(box: WikilinkSourceBox) {
  return (context: CompletionContext): CompletionResult | null => {
    const source = box.current;
    const typed = context.matchBefore(TYPED);
    if (source === null || typed === null) {
      return null;
    }
    const query = typed.text.slice(OPEN.length).trim();
    const options: Completion[] = source.targets
      .filter((target) => target.name !== source.current)
      .map(({ name, path }) => ({
        label: name,
        detail: path,
        type: WikilinkOptionType.Doc,
        section: DOCS_SECTION,
        apply: `${name}${CLOSE}`,
      }));
    const known = query === source.current;
    const { create } = source;
    if (
      create !== undefined &&
      query !== '' &&
      !known &&
      !source.targets.some((target) => target.name === query)
    ) {
      options.push({
        label: query,
        displayLabel: createLabel(query),
        type: WikilinkOptionType.Create,
        section: CREATE_SECTION,
        apply: (view, _completion, from, to) =>
          createAndLink(view, { create, title: query, from, to }),
      });
    }
    return { from: typed.from + OPEN.length, options };
  };
}

/**
 * 한글 조합 중 Enter · 방향키는 입력기 몫이다. CodeMirror는 조합이 글자를 바꾼 뒤의 키만 무시하므로,
 * 조합이 막 시작된 순간(compositionstart 뒤 첫 키)까지 후보가 저절로 골라지지 않게 막는다
 */
function outsideComposition(command: Command): Command {
  return (view) => !view.compositionStarted && command(view);
}

const composingSafeKeymap = completionKeymap.map((binding) => ({
  ...binding,
  run: binding.run && outsideComposition(binding.run),
}));

/** `[[` 자동완성(I02): 같은 프로젝트 문서(경로와 함께, 지금 문서 빼고), 없는 이름이면 새 문서 만들기 */
export function wikilinkCompletion(box: WikilinkSourceBox): Extension {
  return [
    pendingLinks,
    autocompletion({
      override: [completionSource(box)],
      defaultKeymap: false,
      tooltipClass: () => 'cm-wikilink-completion',
    }),
    Prec.highest(keymap.of(composingSafeKeymap)),
  ];
}
