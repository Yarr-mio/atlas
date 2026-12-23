import * as Y from 'yjs';

const TEAMMATE = 'teammate';

/** 같은 내용을 연 팀원 문서. 한쪽을 고치면 다른 쪽에 바로 간다 */
export function teammateOf(doc: Y.Doc): Y.Doc {
  const theirs = new Y.Doc();
  Y.applyUpdate(theirs, Y.encodeStateAsUpdate(doc), TEAMMATE);
  const relay = (from: Y.Doc, to: Y.Doc) =>
    from.on('update', (update: Uint8Array, origin: unknown) => {
      if (origin !== TEAMMATE) {
        Y.applyUpdate(to, update, TEAMMATE);
      }
    });
  relay(doc, theirs);
  relay(theirs, doc);
  return theirs;
}
