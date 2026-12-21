import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { type RefObject, useEffect, useRef } from 'react';
import {
  type MarkdownEditorSetup,
  markdownExtensions,
} from '@/editors/markdown/lib/markdown-extensions';

/**
 * 감싸개 안에 CodeMirror 화면을 만든다. ref 콜백이 아니라 effect에서 만들고 정리해
 * StrictMode가 붙였다 떼도 화면이 하나만 남는다(realtime-sync 6절)
 */
export function useMarkdownView(
  host: RefObject<HTMLElement | null>,
  {
    text,
    undoOrigin,
    remoteHold,
    label,
    readOnly,
    wikilinkBox,
  }: MarkdownEditorSetup,
): RefObject<EditorView | null> {
  const view = useRef<EditorView | null>(null);
  useEffect(() => {
    const parent = host.current;
    if (parent === null) {
      return undefined;
    }
    const created = new EditorView({
      parent,
      state: EditorState.create({
        doc: text.toJSON(),
        extensions: markdownExtensions({
          text,
          undoOrigin,
          remoteHold,
          label,
          readOnly,
          wikilinkBox,
        }),
      }),
    });
    view.current = created;
    return () => {
      created.destroy();
      view.current = null;
    };
  }, [host, text, undoOrigin, remoteHold, label, readOnly, wikilinkBox]);
  return view;
}
