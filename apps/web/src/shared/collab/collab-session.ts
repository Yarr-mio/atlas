import { type HocuspocusProvider, WebSocketStatus } from '@hocuspocus/provider';
import {
  CollabDenyReason,
  CollabSignal,
  CollabSignalType,
  COLLAB_PATH,
} from '@polaris/schema';
import type { Awareness } from 'y-protocols/awareness';
import * as Y from 'yjs';
import { API_BASE } from '@/shared/api-client';
import { trackEditing } from '@/shared/collab/collab-editing';
import { CollabPresenceStore } from '@/shared/collab/collab-presence';
import { HeldProvider } from '@/shared/collab/held-provider';
import { RemoteHold } from '@/shared/collab/remote-hold';
import { resetUndo } from '@/shared/undo/undo-resets';
import { attachQaTcRejectedUpload } from '@/shared/collab/qa-tc-rejected-upload';

/** connecting · connected · disconnected */
export { WebSocketStatus as ConnectionStatus };

type StoreRejected = Extract<
  CollabSignal,
  { type: typeof CollabSignalType.enum.store_rejected }
>;

const SECURE_PAGE_PROTOCOL = 'https:';

/** 문서 연결 상태. 접속자 · 토스트(W03-07)와 저장 오류 표시(D07)가 읽는다 */
export interface CollabConnection {
  status: WebSocketStatus;
  /** 서버와 첫 동기화를 마쳤고 연결이 살아 있다 */
  synced: boolean;
  /** 서버 내용을 한 번이라도 다 받았다. 다시 연결 중에도 남는다(C+10) */
  loaded: boolean;
  /** 연결 거절 이유(I05) */
  denied: CollabDenyReason | null;
  /** 마지막 저장 검증 실패 신호(D07). 다음 저장이 성공해도 남는다 */
  storeRejected: StoreRejected | null;
  /** 서버가 아직 받지 않은 내 변경이 있다(LB-6a · 6b) */
  pending: boolean;
}

const INITIAL: CollabConnection = {
  status: WebSocketStatus.Connecting,
  synced: false,
  loaded: false,
  denied: null,
  storeRejected: null,
  pending: false,
};

/** 같은 출처의 API 아래 웹소켓 주소. 세션 쿠키가 함께 간다 */
export function collabUrl(): string {
  const scheme =
    window.location.protocol === SECURE_PAGE_PROTOCOL ? 'wss' : 'ws';
  return `${scheme}://${window.location.host}${API_BASE}${COLLAB_PATH}`;
}

function parseSignal(payload: string): CollabSignal | null {
  try {
    const parsed = CollabSignal.safeParse(JSON.parse(payload));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export interface CollabSessionOptions {
  /**
   * 접속자로 알릴지(C-13). 끄면 awareness에 내 이름표를 싣지 않아 그 문서의 "함께 보는 팀원"에 보이지 않는다.
   * 다른 문서 항목을 읽기만 할 때(예: 스토리보드가 PRD 요구사항을 읽음) 끈다
   */
  readonly announce?: boolean;
}

/** 문서 하나의 Y.Doc + Hocuspocus 연결. 연결 상태는 외부 스토어(useSyncExternalStore)로 읽는다 */
export class CollabSession {
  readonly doc = new Y.Doc();
  /** 같은 문서를 보는 사람들(awareness) */
  readonly presence = new CollabPresenceStore();
  /** 받은 원격 메시지 보류(D-18). Markdown 편집기가 한글 조합 중에 닫는다 */
  readonly remoteHold = new RemoteHold();
  private readonly url: string;
  private readonly documentId: string;
  private readonly announce: boolean;
  private provider: HocuspocusProvider | null = null;
  private stopTrackingEditing: (() => void) | null = null;
  private state: CollabConnection = INITIAL;
  private readonly listeners = new Set<() => void>();

  constructor(
    url: string,
    documentId: string,
    { announce = true }: CollabSessionOptions = {},
  ) {
    this.url = url;
    this.documentId = documentId;
    this.announce = announce;
    attachQaTcRejectedUpload(this.doc, documentId, () => this.provider);
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly getSnapshot = (): CollabConnection => this.state;

  /** 지금 연결의 awareness. provider를 닫으면 함께 사라져 다시 연결하면 바뀐다 */
  readonly getAwareness = (): Awareness | null =>
    this.provider?.awareness ?? null;

  connect(): void {
    if (this.provider) {
      return;
    }
    this.provider = new HeldProvider(
      {
        url: this.url,
        name: this.documentId,
        document: this.doc,
        onStatus: ({ status }) =>
          this.update({
            status,
            synced: this.state.synced && status === WebSocketStatus.Connected,
          }),
        onSynced: ({ state }) =>
          this.update({ synced: state, loaded: this.state.loaded || state }),
        onAuthenticationFailed: ({ reason }) => {
          const denied = CollabDenyReason.safeParse(reason);
          this.update({ denied: denied.success ? denied.data : 'not_found' });
        },
        onUnsyncedChanges: ({ number }) => this.update({ pending: number > 0 }),
        onStateless: ({ payload }) => this.receive(payload),
      },
      this.remoteHold,
    );
    if (this.provider.awareness && this.announce) {
      this.presence.attach(this.provider.awareness);
      this.stopTrackingEditing = trackEditing(this.provider.awareness);
    }
    this.notify();
  }

  /** 연결만 닫는다. Y.Doc은 남아 다시 connect하면 이어서 동기화한다 */
  disconnect(): void {
    this.stopTrackingEditing?.();
    this.stopTrackingEditing = null;
    this.presence.detach();
    this.provider?.destroy();
    this.provider = null;
    this.remoteHold.clear();
    this.update({ status: WebSocketStatus.Disconnected, synced: false });
  }

  private receive(payload: string): void {
    const signal = parseSignal(payload);
    if (signal?.type === CollabSignalType.enum.store_rejected) {
      this.update({ storeRejected: signal });
    } else if (signal?.type === CollabSignalType.enum.presence_self) {
      this.presence.setSelf(signal.user);
    } else if (signal?.type === CollabSignalType.enum.content_replaced) {
      resetUndo(this.doc);
    }
  }

  private update(patch: Partial<CollabConnection>): void {
    this.state = { ...this.state, ...patch };
    this.notify();
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}
