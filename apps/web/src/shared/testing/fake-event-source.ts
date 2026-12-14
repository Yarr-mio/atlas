/** 브라우저 테스트에서 앱 틀이 SSE(/api/.../events)에 실제로 붙지 않게 하는 가짜. 열리지도 닫히지도 않는다 */
class FakeEventSource extends EventTarget {
  static readonly CONNECTING = 0;
  readonly readyState = FakeEventSource.CONNECTING;
  readonly url: string;

  constructor(url: string | URL) {
    super();
    this.url = String(url);
  }

  close(): void {}
}

globalThis.EventSource = FakeEventSource as unknown as typeof EventSource;
