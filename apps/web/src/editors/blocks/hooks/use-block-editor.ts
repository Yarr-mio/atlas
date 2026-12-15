import type { EditorState } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import {
  type RefCallback,
  type RefObject,
  useCallback,
  useRef,
  useState,
} from 'react';
import type { Awareness } from 'y-protocols/awareness';
import type * as Y from 'yjs';
import type { MenuKeyHandler } from '@/editors/blocks/lib/block-plugins';
import {
  type BlockEditorSetup,
  createBlockView,
} from '@/editors/blocks/lib/create-block-view';

export interface BlockEditorInput {
  body: Y.XmlFragment;
  label: string;
  /** 화면을 만들 때 부른다. 바뀌면 화면을 다시 만들므로 useCallback으로 넘긴다 */
  createSetup: () => BlockEditorSetup;
  awareness: Awareness | null;
  /** 화면을 만들면 바로 입력을 받는다(정책 셀처럼 눌러야 열리는 편집기) */
  autoFocus?: boolean;
}

export interface BlockEditorView {
  mount: RefCallback<HTMLDivElement>;
  view: EditorView | null;
  state: EditorState | null;
  /** 열린 `/` 메뉴가 키를 먼저 받도록 여기에 처리기를 둔다 */
  menuKeysRef: RefObject<MenuKeyHandler | null>;
}

/** 블록 편집기(PRD-5): ProseMirror 화면 하나를 Y.XmlFragment에 붙인다 */
export function useBlockEditor({
  body,
  label,
  createSetup,
  awareness,
  autoFocus,
}: BlockEditorInput): BlockEditorView {
  const [view, setView] = useState<EditorView | null>(null);
  const [state, setState] = useState<EditorState | null>(null);
  const menuKeysRef = useRef<MenuKeyHandler | null>(null);

  const mount = useCallback<RefCallback<HTMLDivElement>>(
    (element) => {
      if (!element) {
        return undefined;
      }
      const editor = createBlockView(element, {
        body,
        label,
        setup: createSetup(),
        menuKeysRef,
        awareness,
        onState: setState,
      });
      if (autoFocus) {
        editor.focus();
      }
      setView(editor);
      setState(editor.state);
      return () => {
        editor.destroy();
        setView(null);
        setState(null);
      };
    },
    [body, label, createSetup, awareness, autoFocus],
  );

  return { mount, view, state, menuKeysRef };
}
