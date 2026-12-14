import type { EditorState } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import {
  type RefCallback,
  type RefObject,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { Awareness } from 'y-protocols/awareness';
import type * as Y from 'yjs';
import {
  createSectionView,
  type SectionEditorHandlers,
} from '@/editors/prd/create-section-view';
import type { MenuKeyHandler } from '@/editors/prd/editor-plugins';

export interface SectionEditorInput {
  body: Y.XmlFragment;
  label: string;
  placeholderText: string;
  handlers: SectionEditorHandlers;
  awareness: Awareness | null;
}

export interface SectionEditor {
  mount: RefCallback<HTMLDivElement>;
  view: EditorView | null;
  state: EditorState | null;
  /** 열린 `/` 메뉴가 키를 먼저 받도록 여기에 처리기를 둔다 */
  menuKeysRef: RefObject<MenuKeyHandler | null>;
}

/** 절 본문 편집기(PRD-5): ProseMirror 화면 하나를 그 절의 Y.XmlFragment에 붙인다 */
export function useSectionEditor({
  body,
  label,
  placeholderText,
  handlers,
  awareness,
}: SectionEditorInput): SectionEditor {
  const [view, setView] = useState<EditorView | null>(null);
  const [state, setState] = useState<EditorState | null>(null);
  const menuKeysRef = useRef<MenuKeyHandler | null>(null);
  const handlersRef = useRef(handlers);

  useLayoutEffect(() => {
    handlersRef.current = handlers;
  });

  const mount = useCallback<RefCallback<HTMLDivElement>>(
    (element) => {
      if (!element) {
        return undefined;
      }
      const editor = createSectionView(element, {
        body,
        label,
        placeholderText,
        menuKeysRef,
        awareness,
        handlersRef,
        onState: setState,
      });
      setView(editor);
      setState(editor.state);
      return () => {
        editor.destroy();
        setView(null);
        setState(null);
      };
    },
    [body, label, placeholderText, awareness],
  );

  return { mount, view, state, menuKeysRef };
}
