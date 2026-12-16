import {
  HocuspocusProvider,
  HocuspocusProviderWebsocket,
} from '@hocuspocus/provider';
import { COLLAB_PATH } from '@polaris/schema';
import * as Y from 'yjs';

const WAIT_TIMEOUT_MS = 15_000;
const POLL_MS = 20;

export interface CollabClient {
  doc: Y.Doc;
  provider: HocuspocusProvider;
  stateless: string[];
  /** 문서 연결이 닫힌 이유(서버가 닫으면 쌓인다) */
  closes: string[];
  /** 문서 연결과 소켓을 닫는다 */
  close(): void;
}

/** Node의 WebSocket(undici)은 headers를 받는다. 브라우저처럼 세션 쿠키를 싣는다 */
function socketWithCookie(cookie: string | null) {
  return class extends WebSocket {
    constructor(url: string | URL, protocols?: string | string[]) {
      const init = { protocols, headers: cookie ? { cookie } : {} };
      super(url, init);
    }
  };
}

function open(baseUrl: string, name: string, cookie: string | null) {
  const client: CollabClient = {
    doc: new Y.Doc(),
    provider: undefined as unknown as HocuspocusProvider,
    stateless: [],
    closes: [],
    close() {
      client.provider.destroy();
      socket.destroy();
    },
  };
  const socket = new HocuspocusProviderWebsocket({
    url: `${baseUrl.replace(/^http/, 'ws')}${COLLAB_PATH}`,
    WebSocketPolyfill: socketWithCookie(cookie),
  });
  const ready = new Promise<string | null>((resolve) => {
    client.provider = new HocuspocusProvider({
      websocketProvider: socket,
      name,
      document: client.doc,
      onSynced: () => resolve(null),
      onAuthenticationFailed: ({ reason }) => resolve(reason),
      onStateless: ({ payload }) => client.stateless.push(payload),
      onClose: ({ event }) => client.closes.push(event.reason),
    });
    client.provider.attach();
  });
  return { client, ready };
}

/** 동기화까지 기다린다. 거절되면 실패한다 */
export async function connect(
  baseUrl: string,
  name: string,
  cookie: string | null,
): Promise<CollabClient> {
  const { client, ready } = open(baseUrl, name, cookie);
  const denied = await ready;
  if (denied !== null) {
    client.close();
    throw new Error(`연결 거절: ${denied}`);
  }
  return client;
}

/** 거절 이유를 돌려준다. 연결되면 실패한다 */
export async function denialOf(
  baseUrl: string,
  name: string,
  cookie: string | null,
): Promise<string> {
  const { client, ready } = open(baseUrl, name, cookie);
  const denied = await ready;
  client.close();
  if (denied === null) {
    throw new Error('연결이 거절되지 않음');
  }
  return denied;
}

export async function waitFor<T>(
  probe: () => T | Promise<T>,
  timeout = WAIT_TIMEOUT_MS,
): Promise<NonNullable<T>> {
  const start = Date.now();
  for (;;) {
    const value = await probe();
    if (value) {
      return value;
    }
    if (Date.now() - start > timeout) {
      throw new Error('waitFor 시간 초과');
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
}
