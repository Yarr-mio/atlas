import * as Y from 'yjs';

const REPLAY_ORIGIN = Symbol('restore-replay');

/**
 * 문서를 지난 상태(state, 이 문서의 이전 시점)의 내용으로 되돌리는 변경을 doc에 낸다(저장 L3 복원).
 * 지난 상태 위에 그 뒤 변경을 다시 얹고 그것만 실행 취소해 얻은 변경이라, 덮어쓰기가 아닌 앞으로 가는 변경이다.
 * 그래서 늦게 붙은 편집 세션이 옛 상태를 가져와도 복원이 풀리지 않고, 그 뒤 변경이 없던 값은 그대로 둔다
 */
export function restoreState(doc: Y.Doc, state: Uint8Array): void {
  const past = new Y.Doc();
  Y.applyUpdate(past, state);
  const replay = new Y.UndoManager(past, {
    trackedOrigins: new Set([REPLAY_ORIGIN]),
  });
  Y.applyUpdate(
    past,
    Y.encodeStateAsUpdate(doc, Y.encodeStateVector(past)),
    REPLAY_ORIGIN,
  );
  replay.undo();
  const revert = Y.encodeStateAsUpdate(past, Y.encodeStateVector(doc));
  replay.destroy();
  past.destroy();
  Y.applyUpdate(doc, revert);
}
