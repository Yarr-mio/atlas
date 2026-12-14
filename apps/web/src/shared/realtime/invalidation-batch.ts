import {
  hashKey,
  type QueryClient,
  type QueryKey,
} from '@tanstack/react-query';

/** 대량 작업에서 몰리는 이벤트를 모으는 시간 */
export const INVALIDATION_BATCH_MS = 100;

/** 모은 키의 중복을 빼고 한 번에 무효화한다 */
export class InvalidationBatch {
  private readonly client: QueryClient;
  private readonly pending = new Map<string, QueryKey>();
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(client: QueryClient) {
    this.client = client;
  }

  add(keys: QueryKey[]): void {
    for (const key of keys) {
      this.pending.set(hashKey(key), key);
    }
    this.timer ??= setTimeout(() => this.flush(), INVALIDATION_BATCH_MS);
  }

  cancel(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.pending.clear();
  }

  private flush(): void {
    this.timer = undefined;
    const keys = [...this.pending.values()];
    this.pending.clear();
    for (const queryKey of keys) {
      void this.client.invalidateQueries({ queryKey });
    }
  }
}
