import type { Schema } from 'prosemirror-model';
import { EditorState, type Plugin } from 'prosemirror-state';
import { type DirectEditorProps, EditorView } from 'prosemirror-view';
import type { RefObject } from 'react';
import type { Awareness } from 'y-protocols/awareness';
import type * as Y from 'yjs';
import type { HintsOf } from '@/editors/blocks/lib/block-hint';
import {
  blockPlugins,
  type MenuKeyHandler,
} from '@/editors/blocks/lib/block-plugins';

/** 문서가 더하는 화면 처리(PRD 이미지 노드 · 파일 붙여넣기 · 끌어 놓기) */
export type BlockViewProps = Pick<
  DirectEditorProps,
  'nodeViews' | 'handlePaste' | 'handleDrop'
>;

/** 화면을 만들 때 정하는 문서별 설정. 바뀌면 화면을 다시 만든다 */
export interface BlockEditorSetup {
  schema: Schema;
  /** 회색 안내를 띄울 빈 문단 자리 */
  hintsOf: HintsOf;
  /** 문서가 더하는 플러그인(PRD 표) */
  plugins?: readonly Plugin[];
  viewProps?: BlockViewProps;
}

export interface BlockViewInput {
  body: Y.XmlFragment;
  /** 편집 칸의 접근성 이름 */
  label: string;
  setup: BlockEditorSetup;
  menuKeysRef: RefObject<MenuKeyHandler | null>;
  /** 팀원 커서 · 이름표(C-13)를 그릴 문서 awareness. 연결이 없으면 null */
  awareness: Awareness | null;
  onState: (state: EditorState) => void;
}

/** 편집 칸 속성. 접근성 이름이 바뀌면 화면을 다시 만들지 않고 이것만 다시 넣는다 */
export function blockViewAttributes(label: string): Record<string, string> {
  return { role: 'textbox', 'aria-label': label, 'aria-multiline': 'true' };
}

/** 블록 편집 ProseMirror 화면을 element 안에 만든다. 원본은 body(Y.XmlFragment) */
export function createBlockView(
  element: HTMLElement,
  input: BlockViewInput,
): EditorView {
  const { body, label, setup, menuKeysRef, awareness, onState } = input;
  return new EditorView(element, {
    ...setup.viewProps,
    state: EditorState.create({
      schema: setup.schema,
      plugins: blockPlugins({
        body,
        schema: setup.schema,
        hintsOf: setup.hintsOf,
        extraPlugins: setup.plugins ?? [],
        menuKeysRef,
        awareness,
      }),
    }),
    attributes: blockViewAttributes(label),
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
