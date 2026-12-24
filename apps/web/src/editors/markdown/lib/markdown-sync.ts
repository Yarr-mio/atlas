import {
  Annotation,
  type ChangeSpec,
  type Extension,
  type Transaction,
} from '@codemirror/state';
import { EditorView, ViewPlugin, type ViewUpdate } from '@codemirror/view';
import type * as Y from 'yjs';
import type { UndoOrigin } from '@/shared/undo';

/** Y.Text에서 온 변경을 화면에 옮긴 트랜잭션. 다시 Y.Text로 쓰지 않는다 */
const fromYText = Annotation.define<boolean>();

/** 내가 편집기에 쓴 것이 아니라 문서에서 온 변경(팀원 · ⌘Z · 명령)인지 */
export const isSyncedChange = (transaction: Transaction): boolean =>
  transaction.annotation(fromYText) === true;

function changesOf(delta: Y.YTextEvent['delta']): ChangeSpec[] {
  const changes: ChangeSpec[] = [];
  let pos = 0;
  for (const op of delta) {
    if (typeof op.insert === 'string') {
      changes.push({ from: pos, insert: op.insert });
    } else if (op.delete !== undefined) {
      changes.push({ from: pos, to: pos + op.delete });
      pos += op.delete;
    } else if (op.retain !== undefined) {
      pos += op.retain;
    }
  }
  return changes;
}

/**
 * CodeMirror ↔ Y.Text 동기화(y-codemirror.next ySync와 같은 방식). 내 입력은 문서 화면의 undoOrigin으로 써서
 * 공통 ⌘Z(useDocUndo, Y.UndoManager captureTimeout 500ms)가 되돌린다.
 * 내가 쓴 트랜잭션은 meta로 알아보고, 그 밖(팀원 · ⌘Z · 명령)은 모두 화면에 옮긴다
 */
export function markdownSync(text: Y.Text, undoOrigin: UndoOrigin): Extension {
  return ViewPlugin.define((view: EditorView) => {
    const writer = {};
    const observer = (event: Y.YTextEvent, transaction: Y.Transaction) => {
      if (transaction.meta.get(writer) === true) {
        return;
      }
      view.dispatch({
        changes: changesOf(event.delta),
        annotations: fromYText.of(true),
      });
    };
    text.observe(observer);
    return {
      update(update: ViewUpdate) {
        if (!update.docChanged || update.transactions.some(isSyncedChange)) {
          return;
        }
        text.doc!.transact((transaction) => {
          transaction.meta.set(writer, true);
          let shift = 0;
          update.changes.iterChanges((...[fromA, toA, , , inserted]) => {
            const insert = inserted.sliceString(0, inserted.length, '\n');
            if (toA > fromA) {
              text.delete(fromA + shift, toA - fromA);
            }
            if (insert.length > 0) {
              text.insert(fromA + shift, insert);
            }
            shift += insert.length - (toA - fromA);
          });
        }, undoOrigin);
      },
      destroy() {
        text.unobserve(observer);
      },
    };
  });
}
