import { API_BASE } from '@/shared/api-client';

/**
 * 브라우저 테스트에서 같은 출처 /api 웹소켓(문서 collab)이 Vite 프록시를 거쳐 실제 API에 붙지 않게 한다.
 * 이 주소로 만든 소켓은 열리지도 닫히지도 않는다. 다른 주소(collab 테스트 서버 등)는 진짜 WebSocket을 쓴다.
 */
class OfflineWebSocket extends EventTarget {
  readonly readyState = WebSocket.CONNECTING;
  readonly url: string;
  binaryType: BinaryType = 'blob';

  constructor(url: string | URL) {
    super();
    this.url = String(url);
  }

  send(): void {}

  close(): void {}
}

function goesThroughDevProxy(url: string | URL): boolean {
  const target = new URL(url, window.location.href);
  return (
    target.host === window.location.host && target.pathname.startsWith(API_BASE)
  );
}

globalThis.WebSocket = new Proxy(WebSocket, {
  construct(RealWebSocket, args: ConstructorParameters<typeof WebSocket>) {
    const [url] = args;
    return goesThroughDevProxy(url)
      ? new OfflineWebSocket(url)
      : new RealWebSocket(...args);
  },
});
