import * as Y from 'yjs';
import {
  createDocUndoManager,
  type DependentsOf,
} from '@/shared/undo/doc-undo-manager';

const REMOTE = 'remote';

/** 나와 팀원 두 문서. sync()를 부를 때만 주고받는다 */
export function pair(dependentsOf?: DependentsOf) {
  const mine = new Y.Doc();
  const theirs = new Y.Doc();
  const origin = {};
  const undo = createDocUndoManager(mine, origin, dependentsOf);
  const sync = () => {
    Y.applyUpdate(theirs, Y.encodeStateAsUpdate(mine), REMOTE);
    Y.applyUpdate(mine, Y.encodeStateAsUpdate(theirs), REMOTE);
  };
  return { mine, theirs, origin, undo, sync };
}
