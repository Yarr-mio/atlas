import type { Node } from 'prosemirror-model';
import {
  type EditorState,
  Plugin,
  PluginKey,
  TextSelection,
} from 'prosemirror-state';
import { Decoration, DecorationSet } from 'prosemirror-view';
import { webTextParts } from '@/shared/web-text';

const WEB_LINK_CLASS = 'incident-web-link';
const NEW_TAB = '_blank';
const WINDOW_FEATURES = 'noopener,noreferrer';

const linkKey = new PluginKey<DecorationSet>('incident-web-link');

/** 본문 링크의 공통 속성, 끌어서 글을 고를 수 있게 링크 끌기는 끔 */
export function webLinkAttrs(href: string): Record<string, string> {
  return {
    href,
    target: NEW_TAB,
    rel: 'noreferrer',
    draggable: 'false',
    class: WEB_LINK_CLASS,
  };
}

/** 누른 자리의 본문 링크, 없으면 null */
export function webLinkAt(target: EventTarget | null): string | null {
  const link =
    target instanceof Element
      ? target.closest<HTMLAnchorElement>(`a.${WEB_LINK_CLASS}`)
      : null;
  return link?.href ?? null;
}

/** 끌어서 글을 고른 상태, 칸 자체를 고른 것은 제외 */
function hasSelectedText({ selection }: EditorState): boolean {
  return (
    selection instanceof TextSelection &&
    !selection.empty &&
    getSelection()?.isCollapsed === false
  );
}

function linkDecorations(doc: Node): DecorationSet {
  const links: Decoration[] = [];
  doc.descendants((node, pos) => {
    for (const { text, start, href } of webTextParts(node.text ?? '')) {
      if (href !== null) {
        const from = pos + start;
        links.push(
          Decoration.inline(from, from + text.length, {
            nodeName: 'a',
            ...webLinkAttrs(href),
          }),
        );
      }
    }
  });
  return DecorationSet.create(doc, links);
}

/** 본문에 쓴 웹 주소를 링크로 표시하고 누르면 새 탭으로 열기, 저장 내용은 글 그대로 */
export function webLinkPlugin(): Plugin<DecorationSet> {
  return new Plugin<DecorationSet>({
    key: linkKey,
    state: {
      init: (_config, { doc }) => linkDecorations(doc),
      apply: (tr, links) => (tr.docChanged ? linkDecorations(tr.doc) : links),
    },
    props: {
      decorations: (state) => linkKey.getState(state),
      handleDOMEvents: {
        // 편집 중인 글의 링크는 브라우저가 열지 않아 직접 열기
        click: (view, event) => {
          const href = webLinkAt(event.target);
          if (href === null) {
            return false;
          }
          event.preventDefault();
          if (!hasSelectedText(view.state)) {
            window.open(href, NEW_TAB, WINDOW_FEATURES);
          }
          return true;
        },
      },
    },
  });
}
