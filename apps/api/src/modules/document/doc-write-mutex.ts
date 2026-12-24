import { Injectable } from '@nestjs/common';

/**
 * 문서별 비동기 쓰기 직렬화.
 * 같은 문서에 에이전트/역연산 쓰기가 동시에 들어와도 사본 Y.Doc이 1개씩만 생성되게 제한한다.
 */
@Injectable()
export class DocWriteMutex {
  private readonly queues = new Map<string, Promise<unknown>>();

  async run<T>(documentId: string, task: () => Promise<T>): Promise<T> {
    const previous = this.queues.get(documentId) ?? Promise.resolve();
    let release: () => void = () => undefined;
    const current = new Promise<void>((resolve) => {
      release = resolve;
    });
    const tail = previous.then(() => current);
    this.queues.set(documentId, tail);

    await previous;
    try {
      return await task();
    } finally {
      release();
      if (this.queues.get(documentId) === tail) {
        this.queues.delete(documentId);
      }
    }
  }
}
