import * as Y from 'yjs';
import { checkQaTcDoc } from './qa-tc-validation.ts';

export interface QaTcRejectedSnapshotOptions {
  isRemote: (origin: unknown) => boolean;
  upload: (state: Uint8Array) => Promise<void>;
}

const RETRY_DELAY_MS = 1000;

interface SnapshotState {
  previous: Uint8Array;
  retained: Uint8Array | null;
  uploading: boolean;
  stopped: boolean;
  retry: ReturnType<typeof setTimeout> | null;
}

function snapshot(doc: Y.Doc): Uint8Array {
  return new Uint8Array(Y.encodeStateAsUpdate(doc));
}

function invalid(state: Uint8Array): boolean {
  const doc = new Y.Doc();
  Y.applyUpdate(doc, state);
  const result = !checkQaTcDoc(doc).ok;
  doc.destroy();
  return result;
}

function send(
  state: SnapshotState,
  options: QaTcRejectedSnapshotOptions,
): void {
  if (!state.retained || state.uploading || state.stopped) {
    return;
  }
  const uploaded = state.retained;
  state.uploading = true;
  void options
    .upload(uploaded)
    .then(() => {
      if (state.retained === uploaded) {
        state.retained = null;
      }
    })
    .catch(() => {
      if (state.stopped || state.retry) {
        return;
      }
      state.retry = setTimeout(() => {
        state.retry = null;
        send(state, options);
      }, RETRY_DELAY_MS);
    })
    .finally(() => {
      state.uploading = false;
      if (state.retained && state.retained !== uploaded) {
        send(state, options);
      }
    });
}

function remember(
  state: SnapshotState,
  current: Uint8Array,
  remote: boolean,
  currentValid: boolean,
): boolean {
  if (remote && invalid(state.previous) && currentValid) {
    state.retained = state.previous;
    return true;
  }
  if (!currentValid) {
    state.retained = current;
  }
  return false;
}

/**
 * 원격 복구 적용 전 로컬 상태 사본의 분리 업로드
 * 로컬 변경으로 갱신한 사본 유지
 */
export function preserveQaTcRejectedSnapshot(
  doc: Y.Doc,
  options: QaTcRejectedSnapshotOptions,
): () => void {
  const previous = snapshot(doc);
  const state: SnapshotState = {
    previous,
    retained: checkQaTcDoc(doc).ok ? null : previous,
    uploading: false,
    stopped: false,
    retry: null,
  };
  const onUpdate = (_update: Uint8Array, origin: unknown) => {
    const current = snapshot(doc);
    const upload = remember(
      state,
      current,
      options.isRemote(origin),
      checkQaTcDoc(doc).ok,
    );
    state.previous = current;
    if (upload) {
      send(state, options);
    }
  };
  doc.on('update', onUpdate);
  if (state.retained) {
    send(state, options);
  }
  return () => {
    state.stopped = true;
    if (state.retry) {
      clearTimeout(state.retry);
    }
    doc.off('update', onUpdate);
  };
}
