import * as Y from 'yjs';
import {
  Awareness,
  applyAwarenessUpdate,
  encodeAwarenessUpdate,
} from 'y-protocols/awareness';

const RELAY_ORIGIN = 'local-relay';

/**
 * 같은 페이지 안의 Y.Doc 여러 개를 이어 주는 provider.
 * pause() 중이거나 받는 쪽이 hold 상태면 큐에 쌓았다가 flush()/release() 때 보낸다.
 */
export class LocalRelay {
  constructor() {
    this.peers = [];
    this.paused = false;
    this.queue = [];
  }

  join(name) {
    const doc = new Y.Doc();
    const awareness = new Awareness(doc);
    const peer = { name, doc, awareness, held: false };
    for (const other of this.peers) {
      Y.applyUpdate(doc, Y.encodeStateAsUpdate(other.doc), RELAY_ORIGIN);
    }
    doc.on('update', (update, origin) => {
      if (origin !== RELAY_ORIGIN)
        this.send(peer, (target) =>
          Y.applyUpdate(target.doc, update, RELAY_ORIGIN),
        );
    });
    awareness.on('update', ({ added, updated, removed }, origin) => {
      if (origin === RELAY_ORIGIN) return;
      const update = encodeAwarenessUpdate(awareness, [
        ...added,
        ...updated,
        ...removed,
      ]);
      this.send(peer, (target) =>
        applyAwarenessUpdate(target.awareness, update, RELAY_ORIGIN),
      );
    });
    this.peers.push(peer);
    return peer;
  }

  send(from, deliver) {
    for (const target of this.peers) {
      if (target === from) continue;
      this.queue.push({ target, deliver });
    }
    this.drain();
  }

  drain() {
    if (this.paused) return;
    const pending = this.queue.splice(0);
    for (const entry of pending) {
      if (entry.target.held) this.queue.push(entry);
      else entry.deliver(entry.target);
    }
  }

  pause() {
    this.paused = true;
  }

  flush() {
    this.paused = false;
    this.drain();
  }

  /** 이 peer로 들어오는 업데이트를 잠시 붙잡는다(조합 중 원격 반영 보류 실험용). */
  hold(peer) {
    peer.held = true;
  }

  release(peer) {
    peer.held = false;
    this.drain();
  }
}
