import {
  type EditorState,
  type Extension,
  StateEffect,
} from '@codemirror/state';
import {
  Decoration,
  type DecorationSet,
  EditorView,
  ViewPlugin,
  type ViewUpdate,
} from '@codemirror/view';
import type * as Y from 'yjs';
import {
  encodeTextRange,
  type MarkdownCommentsValue,
  resolveTextRange,
} from '@/editors/markdown/comments';

/** 편집기가 읽는 댓글 상태 */
export interface CommentSource {
  doc: Y.Doc;
  comments: MarkdownCommentsValue | null;
}

/** React가 바꾸는 댓글 상태. 편집기 확장이 구독해 바뀌면 다시 그린다(화면을 다시 만들지 않는다) */
export interface CommentStore {
  get: () => CommentSource;
  set: (source: CommentSource) => void;
  subscribe: (listener: () => void) => () => void;
}

export function createCommentStore(initial: CommentSource): CommentStore {
  let current = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => current,
    set: (source) => {
      current = source;
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const refreshCommentRanges = StateEffect.define<null>();

const RANGE_CLASS = 'cm-comment-range';
const FOCUSED_CLASS = 'cm-comment-range-focused';
export const THREAD_ATTRIBUTE = 'data-comment-thread';
/** 가까운 H2(대상 이름): `## 제목`. `###`부터는 아니다 */
const H2 = /^##(?!#)\s+(.+?)\s*#*\s*$/;

function decorationsOf(
  { doc, comments }: CommentSource,
  length: number,
): DecorationSet {
  if (!comments) {
    return Decoration.none;
  }
  const ranges = comments.marks.flatMap(({ threadId, range }) => {
    const span = resolveTextRange(doc, range);
    const to = Math.min(span?.to ?? 0, length);
    if (!span || to <= span.from) {
      return [];
    }
    const focused = threadId === comments.focus;
    return [
      Decoration.mark({
        class: focused ? `${RANGE_CLASS} ${FOCUSED_CLASS}` : RANGE_CLASS,
        attributes: { [THREAD_ATTRIBUTE]: threadId },
      }).range(span.from, to),
    ];
  });
  return Decoration.set(ranges, true);
}

/** pos 위로 가장 가까운 H2 제목. 없으면 null */
export function headingAbove(state: EditorState, pos: number): string | null {
  for (let line = state.doc.lineAt(pos).number; line >= 1; line -= 1) {
    const match = H2.exec(state.doc.line(line).text);
    if (match?.[1]) {
      return match[1];
    }
  }
  return null;
}

/** 강조 · 고른 글 알림 · 패널에서 고른 대화로 스크롤 */
class CommentRangeView {
  decorations: DecorationSet;
  private selected = '';
  private focus: string | null = null;
  private readonly unsubscribe: () => void;

  constructor(
    view: EditorView,
    private readonly text: Y.Text,
    private readonly store: CommentStore,
  ) {
    this.decorations = decorationsOf(store.get(), view.state.doc.length);
    this.unsubscribe = store.subscribe(() => this.refresh(view));
  }

  update(update: ViewUpdate) {
    const refreshed = update.transactions.some((tr) =>
      tr.effects.some((effect) => effect.is(refreshCommentRanges)),
    );
    if (update.docChanged || refreshed) {
      this.decorations = decorationsOf(
        this.store.get(),
        update.state.doc.length,
      );
    }
    if (update.selectionSet || update.docChanged || refreshed) {
      this.report(update.state);
    }
  }

  destroy() {
    this.unsubscribe();
  }

  /** 댓글 상태가 바뀌었다: 다시 그리고, 패널에서 고른 대화가 바뀌었으면 그 글로 스크롤한다 */
  private refresh(view: EditorView) {
    const { doc, comments } = this.store.get();
    const focus = comments?.focus ?? null;
    const mark = comments?.marks.find(({ threadId }) => threadId === focus);
    const span = mark ? resolveTextRange(doc, mark.range) : null;
    const scroll =
      focus !== this.focus && span && span.from <= view.state.doc.length;
    this.focus = focus;
    view.dispatch({
      effects: [
        refreshCommentRanges.of(null),
        ...(scroll && span
          ? [EditorView.scrollIntoView(span.from, { y: 'center' })]
          : []),
      ],
    });
  }

  private report(state: EditorState) {
    const { from, to } = state.selection.main;
    const key = from < to ? `${from}:${to}` : '';
    if (key === this.selected) {
      return;
    }
    this.selected = key;
    this.store.get().comments?.select(
      key
        ? {
            range: encodeTextRange(this.text, { from, to }),
            heading: headingAbove(state, from),
          }
        : null,
    );
  }
}

/** 강조를 누르면 그 대화를 연다 */
function openOnClick(store: CommentStore): Extension {
  return EditorView.domEventHandlers({
    click: (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const threadId = target
        ?.closest(`[${THREAD_ATTRIBUTE}]`)
        ?.getAttribute(THREAD_ATTRIBUTE);
      if (threadId) {
        store.get().comments?.open(threadId);
      }
      return false;
    },
  });
}

/**
 * 본문 댓글(W11-07 I01): 미해결 대화의 글을 강조하고, 강조를 누르면 그 대화를 열고,
 * 고른 글(시작 · 끝 상대 위치)과 그 위 가장 가까운 H2를 댓글 기능에 알린다
 */
export function commentRanges(text: Y.Text, store: CommentStore): Extension {
  return [
    ViewPlugin.define((view) => new CommentRangeView(view, text, store), {
      decorations: (value) => value.decorations,
    }),
    openOnClick(store),
  ];
}
