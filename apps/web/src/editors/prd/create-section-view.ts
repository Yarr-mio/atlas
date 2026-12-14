import { PRD_IMAGE_NODE } from '@polaris/schema';
import { EditorState } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import type { RefObject } from 'react';
import type { Awareness } from 'y-protocols/awareness';
import type * as Y from 'yjs';
import {
  type MenuKeyHandler,
  sectionPlugins,
} from '@/editors/prd/editor-plugins';
import { ImageView, type ImageUrlResolver } from '@/editors/prd/image-view';
import { prdSchema } from '@/editors/prd/prd-schema';

/** 붙여넣기 · 끌어 놓기로 받은 파일을 pos에 넣는다. 받았으면 true */
export type FilesHandler = (
  view: EditorView,
  pos: number,
  files: File[],
) => boolean;

export interface SectionEditorHandlers {
  resolveUrl: ImageUrlResolver;
  onFiles: FilesHandler;
}

export interface SectionViewInput {
  body: Y.XmlFragment;
  label: string;
  placeholderText: string;
  menuKeysRef: RefObject<MenuKeyHandler | null>;
  /** 팀원 커서 · 이름표(C-13)를 그릴 문서 awareness. 연결이 없으면 null */
  awareness: Awareness | null;
  /** 화면을 만든 뒤 바뀔 수 있어 ref로 늘 최신 것을 부른다 */
  handlersRef: RefObject<SectionEditorHandlers>;
  onState: (state: EditorState) => void;
}

function filesOf(data: DataTransfer | null): File[] {
  return Array.from(data?.files ?? []);
}

/** 절 본문 ProseMirror 화면을 element 안에 만든다. 원본은 body(Y.XmlFragment) */
export function createSectionView(
  element: HTMLElement,
  input: SectionViewInput,
): EditorView {
  const {
    body,
    placeholderText,
    menuKeysRef,
    awareness,
    handlersRef,
    onState,
  } = input;
  return new EditorView(element, {
    state: EditorState.create({
      schema: prdSchema,
      plugins: sectionPlugins({
        body,
        placeholderText,
        menuKeysRef,
        awareness,
      }),
    }),
    attributes: {
      role: 'textbox',
      'aria-label': `${input.label} 본문`,
      'aria-multiline': 'true',
    },
    nodeViews: {
      [PRD_IMAGE_NODE]: (node, view, getPos) =>
        new ImageView(node, view, getPos, (assetId) =>
          handlersRef.current.resolveUrl(assetId),
        ),
    },
    handlePaste: (view, event) =>
      handlersRef.current.onFiles(
        view,
        view.state.selection.from,
        filesOf(event.clipboardData),
      ),
    handleDrop: (view, event, _slice, moved) => {
      if (moved) {
        return false;
      }
      const at = view.posAtCoords({ left: event.clientX, top: event.clientY });
      return handlersRef.current.onFiles(
        view,
        at?.pos ?? view.state.selection.from,
        filesOf(event.dataTransfer),
      );
    },
    // 만드는 도중에도(y-prosemirror 첫 그리기) 불리므로 this로 화면을 받는다.
    // y-prosemirror는 awareness 다시 그리기를 다음 틱에 모아 보내므로 그새 닫힌 화면에도 올 수 있다
    dispatchTransaction(this: EditorView, tr) {
      if (this.isDestroyed) {
        return;
      }
      this.updateState(this.state.apply(tr));
      onState(this.state);
    },
  });
}
