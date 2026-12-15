import { HttpStatus } from '@nestjs/common';
import { SSE_EVENT_NAME, type SseEvent } from '@polaris/schema';

// 리뷰(2026-12-17): 이 파일 안에서만 쓰여 export를 뺐다
/** 연결이 중간 장비에서 끊기지 않게 보내는 주석 줄 간격 */
const SSE_PING_MS = 25_000;

const SSE_HEADERS = {
  'content-type': 'text/event-stream; charset=utf-8',
  'cache-control': 'no-cache, no-transform',
  connection: 'keep-alive',
  'x-accel-buffering': 'no',
};

/** express 타입 없이 쓰는 응답 모양 */
export interface SseResponse {
  writeHead(status: number, headers: Record<string, string>): unknown;
  write(chunk: string): boolean;
  end(): unknown;
  on(event: 'close', listener: () => void): unknown;
}

/** text/event-stream 쓰기: 이벤트 · 25초 ping · 닫기 */
export class SseStream {
  private readonly response: SseResponse;
  private readonly ping: NodeJS.Timeout;
  private closed = false;

  constructor(response: SseResponse, onClose: () => void) {
    this.response = response;
    response.writeHead(HttpStatus.OK, SSE_HEADERS);
    response.write(': open\n\n');
    this.ping = setInterval(() => response.write(': ping\n\n'), SSE_PING_MS);
    response.on('close', () => {
      this.stop();
      onClose();
    });
  }

  send(event: SseEvent): void {
    if (!this.closed) {
      this.response.write(
        `event: ${SSE_EVENT_NAME}\ndata: ${JSON.stringify(event)}\n\n`,
      );
    }
  }

  close(): void {
    if (!this.closed) {
      this.stop();
      this.response.end();
    }
  }

  private stop(): void {
    this.closed = true;
    clearInterval(this.ping);
  }
}
