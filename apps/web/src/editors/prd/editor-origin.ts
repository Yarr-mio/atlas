import { ySyncPluginKey } from 'y-prosemirror';
import type * as Y from 'yjs';
import type { UndoOrigin } from '@/shared/undo';

/**
 * y-prosemirror는 내 입력을 언제나 ySyncPluginKey origin으로 쓴다. 그 트랜잭션의 origin을 문서 화면의
 * undoOrigin으로 바꿔 W04-01 공통 ⌘Z(useDocUndo)가 본문 입력도 되돌리게 한다.
 * 팀원 입력은 provider origin이라 바뀌지 않는다. 돌려준 함수로 끈다
 */
export function routeEditorWrites(doc: Y.Doc, origin: UndoOrigin): () => void {
  const onBeforeTransaction = (transaction: Y.Transaction) => {
    if (transaction.origin === ySyncPluginKey) {
      transaction.origin = origin;
    }
  };
  doc.on('beforeTransaction', onBeforeTransaction);
  return () => doc.off('beforeTransaction', onBeforeTransaction);
}
