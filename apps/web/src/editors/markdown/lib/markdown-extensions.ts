import { defaultKeymap } from '@codemirror/commands';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { EditorState, type Extension } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import type * as Y from 'yjs';
import { compositionHold } from '@/editors/markdown/lib/composition-hold';
import { livePreview } from '@/editors/markdown/lib/live-preview';
import { markdownSync } from '@/editors/markdown/lib/markdown-sync';
import {
  wikilinks,
  type WikilinkSourceBox,
} from '@/editors/markdown/wikilinks';
import type { RemoteHold } from '@/shared/collab';
import type { UndoOrigin } from '@/shared/undo';

export interface MarkdownEditorSetup {
  text: Y.Text;
  undoOrigin: UndoOrigin;
  remoteHold: RemoteHold;
  label: string;
  readOnly: boolean;
  /** 위키링크 대상 · 동작(D-5). 비어 있으면 모양만 입힌다 */
  wikilinkBox: WikilinkSourceBox;
}

/**
 * Markdown 편집기 확장(D-1): GFM 문법 + 실시간 미리보기 + Y.Text 동기화 + 조합 중 원격 보류(D-18).
 * 실행 취소는 CodeMirror history가 아니라 문서 화면 공통 ⌘Z(Y.UndoManager)가 맡는다
 */
export function markdownExtensions({
  text,
  undoOrigin,
  remoteHold,
  label,
  readOnly,
  wikilinkBox,
}: MarkdownEditorSetup): Extension[] {
  return [
    markdown({ base: markdownLanguage }),
    EditorView.lineWrapping,
    EditorView.contentAttributes.of({ 'aria-label': label }),
    EditorState.readOnly.of(readOnly),
    EditorView.editable.of(!readOnly),
    keymap.of(defaultKeymap),
    livePreview,
    markdownSync(text, undoOrigin),
    compositionHold(remoteHold),
    wikilinks(wikilinkBox),
  ];
}
