import { syntaxTree } from '@codemirror/language';
import type { EditorState, Range } from '@codemirror/state';
import {
  Decoration,
  type DecorationSet,
  EditorView,
  ViewPlugin,
  type ViewUpdate,
} from '@codemirror/view';

/** 실시간 미리보기 모양 클래스(markdown-editor.css) */
export const PreviewClass = {
  Heading: 'cm-md-heading',
  Strong: 'cm-md-strong',
  Emphasis: 'cm-md-emphasis',
  Strike: 'cm-md-strike',
  InlineCode: 'cm-md-inline-code',
  CodeBlock: 'cm-md-code-block',
  ListMark: 'cm-md-list-mark',
  Quote: 'cm-md-quote',
  Table: 'cm-md-table',
  Guide: 'cm-md-guide',
} as const;

const HEADING_NODE = /^ATXHeading(\d)$/;

/** 노드 전체에 붙이는 글자 모양 */
const INLINE_MARKS: Readonly<Record<string, string>> = {
  StrongEmphasis: PreviewClass.Strong,
  Emphasis: PreviewClass.Emphasis,
  Strikethrough: PreviewClass.Strike,
  InlineCode: PreviewClass.InlineCode,
  ListMark: PreviewClass.ListMark,
  Comment: PreviewClass.Guide,
};

/** 노드가 걸친 줄마다 붙이는 줄 모양 */
const BLOCK_LINES: Readonly<Record<string, string>> = {
  FencedCode: PreviewClass.CodeBlock,
  CodeBlock: PreviewClass.CodeBlock,
  Blockquote: PreviewClass.Quote,
  Table: PreviewClass.Table,
  CommentBlock: PreviewClass.Guide,
};

/** 커서가 그 요소 밖에 있을 때 숨기는 표시 글자. 제목 표시는 뒤 공백까지 숨긴다 */
const HEADER_MARK = 'HeaderMark';
const MARK_GAP = ' ';
const HIDDEN_MARKS = new Set([
  HEADER_MARK,
  'EmphasisMark',
  'StrikethroughMark',
  'CodeMark',
]);
const CODE_BLOCK_PARENTS = new Set(['FencedCode', 'CodeBlock']);

const hidden = Decoration.replace({});

/** 읽기 화면은 커서가 없는 것으로 본다(표시 글자를 다시 보여 주지 않는다) */
function touchesSelection(state: EditorState, from: number, to: number) {
  return (
    !state.readOnly &&
    state.selection.ranges.some((range) => range.from <= to && range.to >= from)
  );
}

function lineDecorations(
  state: EditorState,
  from: number,
  to: number,
  className: string,
): Range<Decoration>[] {
  const decorations: Range<Decoration>[] = [];
  const line = Decoration.line({ class: className });
  for (let pos = from; pos <= to;) {
    const current = state.doc.lineAt(pos);
    decorations.push(line.range(current.from));
    pos = current.to + 1;
  }
  return decorations;
}

function markEnd(
  state: EditorState,
  node: { readonly name: string; readonly to: number },
): number {
  const isHeading = node.name === HEADER_MARK;
  const next = state.doc.sliceString(node.to, node.to + 1);
  return isHeading && next === MARK_GAP ? node.to + 1 : node.to;
}

function previewDecorations(view: EditorView): DecorationSet {
  const { state } = view;
  const decorations: Range<Decoration>[] = [];
  for (const { from, to } of view.visibleRanges) {
    syntaxTree(state).iterate({
      from,
      to,
      enter: (node) => {
        const level = HEADING_NODE.exec(node.name)?.[1];
        if (level !== undefined) {
          decorations.push(
            Decoration.line({
              class: `${PreviewClass.Heading} ${PreviewClass.Heading}-${level}`,
            }).range(state.doc.lineAt(node.from).from),
          );
        }
        const block = BLOCK_LINES[node.name];
        if (block !== undefined) {
          decorations.push(
            ...lineDecorations(state, node.from, node.to, block),
          );
          return !CODE_BLOCK_PARENTS.has(node.name);
        }
        const inline = INLINE_MARKS[node.name];
        if (inline !== undefined && node.to > node.from) {
          decorations.push(
            Decoration.mark({ class: inline }).range(node.from, node.to),
          );
        }
        if (HIDDEN_MARKS.has(node.name)) {
          const parent = node.node.parent;
          const end = markEnd(state, node);
          if (
            parent !== null &&
            end > node.from &&
            !touchesSelection(state, parent.from, parent.to)
          ) {
            decorations.push(hidden.range(node.from, end));
          }
        }
        return undefined;
      },
    });
  }
  return Decoration.set(decorations, true);
}

/**
 * Obsidian식 실시간 미리보기(가장 작은 안): 제목 · 굵게 · 기울임 · 취소선 · 목록 · 코드 · 인용 · 표 · 가이드 주석.
 * 원문은 그대로 두고 모양만 입힌다. 커서가 닿은 요소는 표시 글자(#, **, `)를 다시 보여 준다
 */
export const livePreview = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;

    constructor(view: EditorView) {
      this.decorations = previewDecorations(view);
    }

    update(update: ViewUpdate) {
      if (
        update.docChanged ||
        update.selectionSet ||
        update.viewportChanged ||
        syntaxTree(update.startState) !== syntaxTree(update.state)
      ) {
        this.decorations = previewDecorations(update.view);
      }
    }
  },
  { decorations: (plugin) => plugin.decorations },
);
