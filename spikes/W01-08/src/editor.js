import * as Y from 'yjs';
import { EditorState } from '@codemirror/state';
import {
  EditorView,
  keymap,
  lineNumbers,
  drawSelection,
} from '@codemirror/view';
import { defaultKeymap } from '@codemirror/commands';
import { markdown } from '@codemirror/lang-markdown';
import { yCollab, yUndoManagerKeymap } from 'y-codemirror.next';

const TEXT_KEY = 'markdown';

/** 설계 D-1: 버전마다 Y.Text 하나(Markdown 원문) + Y.UndoManager. CodeMirror history()는 쓰지 않는다. */
export function createEditor({ peer, parent, color, onComposition }) {
  const ytext = peer.doc.getText(TEXT_KEY);
  const undoManager = new Y.UndoManager(ytext);
  peer.awareness.setLocalStateField('user', {
    name: peer.name,
    color,
    colorLight: `${color}33`,
  });

  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc: ytext.toString(),
      extensions: [
        lineNumbers(),
        drawSelection(),
        markdown(),
        keymap.of([...yUndoManagerKeymap, ...defaultKeymap]),
        yCollab(ytext, peer.awareness, { undoManager }),
        EditorView.domEventHandlers({
          compositionstart: (e) => onComposition?.(e),
          compositionupdate: (e) => onComposition?.(e),
          compositionend: (e) => onComposition?.(e),
        }),
      ],
    }),
  });

  return { view, ytext, undoManager };
}
