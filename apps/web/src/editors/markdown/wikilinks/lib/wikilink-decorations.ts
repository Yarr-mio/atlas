import { type Range, StateEffect } from '@codemirror/state';
import {
  Decoration,
  type DecorationSet,
  EditorView,
  ViewPlugin,
  type ViewUpdate,
} from '@codemirror/view';
import { parseWikilinks } from '@polaris/doc-model';
import type { WikilinkSourceBox } from '@/editors/markdown/wikilinks/lib/wikilink-source';

export const WikilinkClass = {
  Link: 'cm-md-wikilink',
  Broken: 'cm-md-wikilink-broken',
} as const;

/** 링크 요소에 대상을 실어 누를 때 읽는다 */
export const WikilinkAttr = {
  Target: 'data-wikilink',
  Heading: 'data-wikilink-heading',
} as const;

const refresh = StateEffect.define<null>();

function linkDecorations(
  view: EditorView,
  box: WikilinkSourceBox,
): DecorationSet {
  const source = box.current;
  const names = new Set(source?.targets.map((target) => target.name));
  if (source?.current) {
    names.add(source.current);
  }
  const known = source !== null;
  const decorations: Range<Decoration>[] = [];
  for (const link of parseWikilinks(view.state.doc.toString())) {
    const broken = known && !names.has(link.target);
    decorations.push(
      Decoration.mark({
        class: broken
          ? `${WikilinkClass.Link} ${WikilinkClass.Broken}`
          : WikilinkClass.Link,
        attributes: {
          [WikilinkAttr.Target]: link.target,
          [WikilinkAttr.Heading]: link.heading ?? '',
          ...(broken ? { title: '끊긴 링크' } : {}),
        },
      }).range(link.from, link.to),
    );
  }
  return Decoration.set(decorations);
}

/** `[[…]]`에 링크 모양을 입히고, 대상 이름에 없으면 "끊긴 링크"로 보인다(D-5) */
export function wikilinkDecorations(box: WikilinkSourceBox) {
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;
      private readonly unsubscribe: () => void;

      constructor(view: EditorView) {
        this.decorations = linkDecorations(view, box);
        this.unsubscribe = box.subscribe(() =>
          view.dispatch({ effects: refresh.of(null) }),
        );
      }

      update(update: ViewUpdate) {
        if (
          update.docChanged ||
          update.transactions.some((tr) =>
            tr.effects.some((effect) => effect.is(refresh)),
          )
        ) {
          this.decorations = linkDecorations(update.view, box);
        }
      }

      destroy() {
        this.unsubscribe();
      }
    },
    { decorations: (plugin) => plugin.decorations },
  );
}

/** 살아 있는 링크를 누르면 대상 문서를 연다 */
export function wikilinkClicks(box: WikilinkSourceBox) {
  return EditorView.domEventHandlers({
    mousedown(event) {
      const link =
        event.button === 0 && event.target instanceof Element
          ? event.target.closest(`[${WikilinkAttr.Target}]`)
          : null;
      const source = box.current;
      if (
        link === null ||
        source === null ||
        link.classList.contains(WikilinkClass.Broken)
      ) {
        return false;
      }
      event.preventDefault();
      const heading = link.getAttribute(WikilinkAttr.Heading) ?? '';
      source.open(
        link.getAttribute(WikilinkAttr.Target) ?? '',
        heading === '' ? null : heading,
      );
      return true;
    },
  });
}
