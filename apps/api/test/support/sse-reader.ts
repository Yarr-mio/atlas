import { SSE_EVENT_NAME, SseEvent } from '@polaris/schema';

const WAIT_MS = 5_000;
const EVENT_LINE = `event: ${SSE_EVENT_NAME}`;
const DATA_PREFIX = 'data: ';

/** text/event-stream 응답을 읽어 change 이벤트를 차례로 꺼낸다 */
export class SseReader {
  private readonly reader: ReadableStreamDefaultReader<string>;
  private readonly queue: SseEvent[] = [];
  private buffer = '';
  ended = false;

  constructor(response: Response) {
    if (!response.body) {
      throw new Error('SSE 응답에 본문이 없다');
    }
    this.reader = response.body
      .pipeThrough(new TextDecoderStream())
      .getReader();
  }

  /** 조건에 맞는 이벤트가 올 때까지 읽는다. 그 앞에 온 이벤트는 돌려준다 */
  async until(
    match: (event: SseEvent) => boolean,
  ): Promise<{ found: SseEvent; before: SseEvent[] }> {
    const before: SseEvent[] = [];
    const deadline = Date.now() + WAIT_MS;
    while (Date.now() < deadline) {
      const event = this.queue.shift() ?? (await this.read());
      if (event === null) {
        break;
      }
      if (event === undefined) {
        continue;
      }
      if (match(event)) {
        return { found: event, before };
      }
      before.push(event);
    }
    throw new Error('기다린 SSE 이벤트가 오지 않았다');
  }

  /** 서버가 스트림을 닫을 때까지 읽는다 */
  async closed(): Promise<void> {
    while ((await this.read()) !== null) {
      this.queue.length = 0;
    }
  }

  cancel(): Promise<void> {
    return this.reader.cancel();
  }

  /** 한 덩어리를 읽어 큐에 넣는다. 끝났으면 null */
  private async read(): Promise<SseEvent | null | undefined> {
    const { done, value } = await this.reader.read();
    if (done) {
      this.ended = true;
      return null;
    }
    this.buffer += value;
    const blocks = this.buffer.split('\n\n');
    this.buffer = blocks.pop() ?? '';
    for (const block of blocks) {
      const lines = block.split('\n');
      const data = lines.find((line) => line.startsWith(DATA_PREFIX));
      if (lines.includes(EVENT_LINE) && data) {
        this.queue.push(
          SseEvent.parse(JSON.parse(data.slice(DATA_PREFIX.length))),
        );
      }
    }
    return this.queue.shift();
  }
}
