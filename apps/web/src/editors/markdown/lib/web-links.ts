import { syntaxTree } from '@codemirror/language';
import type { EditorState, Range } from '@codemirror/state';
import {
  Decoration,
  type DecorationSet,
  type EditorView,
  ViewPlugin,
  type ViewUpdate,
} from '@codemirror/view';

const WEB_LINK_CLASS = 'cm-md-web-link';
const LINK = 'Link';
const URL_NODE = 'URL';
const IMAGE = 'Image';
const WEB_PROTOCOLS = new Set(['http:', 'https:']);

type SyntaxNode = ReturnType<typeof syntaxTree>['topNode'];

const hidden = Decoration.replace({});

/** http · https 주소만 돌려준다(javascript: 같은 주소는 누를 수 없게 null) */
export function webHref(address: string): string | null {
  const url = URL.canParse(address) ? new URL(address) : null;
  return url !== null && WEB_PROTOCOLS.has(url.protocol) ? url.href : null;
}

function anchor(href: string): Decoration {
  return Decoration.mark({
    tagName: 'a',
    class: WEB_LINK_CLASS,
    attributes: { href, target: '_blank', rel: 'noreferrer' },
  });
}

/**
 * `[글](주소)`에서 글만 남기는 장식. 누를 수 없는 주소면 비어 있다.
 * 플러그인은 줄바꿈을 숨길 수 없어 `](주소)`가 줄을 넘어도 비우고, 안의 주소를 맨 주소로 보인다
 */
function foldedLink(state: EditorState, link: SyntaxNode): Range<Decoration>[] {
  const url = link.getChild(URL_NODE);
  const [open, close] = link.getChildren('LinkMark');
  const href = url && webHref(state.doc.sliceString(url.from, url.to));
  if (!open || !close || !href || open.to >= close.from) {
    return [];
  }
  return state.doc.lineAt(close.from).to < link.to
    ? []
    : [
        hidden.range(open.from, open.to),
        anchor(href).range(open.to, close.from),
        hidden.range(close.from, link.to),
      ];
}

function linkDecorations(view: EditorView): DecorationSet {
  const { state } = view;
  const decorations: Range<Decoration>[] = [];
  for (const { from, to } of view.visibleRanges) {
    syntaxTree(state).iterate({
      from,
      to,
      enter: (node) => {
        if (node.name === IMAGE) {
          return false;
        }
        if (node.name === URL_NODE) {
          const href = webHref(state.doc.sliceString(node.from, node.to));
          if (href !== null) {
            decorations.push(anchor(href).range(node.from, node.to));
          }
          return undefined;
        }
        if (node.name === LINK) {
          const folded = foldedLink(state, node.node);
          decorations.push(...folded);
          return folded.length === 0;
        }
        return undefined;
      },
    });
  }
  return Decoration.set(decorations, true);
}

/** 읽기 화면의 웹 주소: `[글](주소)`는 글만 보이고, 맨 주소와 함께 새 탭으로 열린다. http · https만 누를 수 있다 */
export const webLinks = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;

    constructor(view: EditorView) {
      this.decorations = linkDecorations(view);
    }

    update(update: ViewUpdate) {
      if (
        update.docChanged ||
        update.viewportChanged ||
        syntaxTree(update.startState) !== syntaxTree(update.state)
      ) {
        this.decorations = linkDecorations(update.view);
      }
    }
  },
  { decorations: (plugin) => plugin.decorations },
);
