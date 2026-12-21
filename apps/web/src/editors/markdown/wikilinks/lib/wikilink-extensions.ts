import type { Extension } from '@codemirror/state';
import { wikilinkCompletion } from '@/editors/markdown/wikilinks/lib/wikilink-completion';
import {
  wikilinkClicks,
  wikilinkDecorations,
} from '@/editors/markdown/wikilinks/lib/wikilink-decorations';
import type { WikilinkSourceBox } from '@/editors/markdown/wikilinks/lib/wikilink-source';

/** 위키링크 모양 · 끊긴 링크 · 눌러 열기 · `[[` 자동완성(D-5 · I02) */
export function wikilinks(box: WikilinkSourceBox): Extension {
  return [
    wikilinkDecorations(box),
    wikilinkClicks(box),
    wikilinkCompletion(box),
  ];
}
