import { SSE_EVENT_NAME, type SseEntity, type SseEvent } from '@polaris/schema';
import { vi } from 'vitest';

/** 앱 틀이 여는 SSE를 붙잡아 테스트가 변경 알림을 흘려보낸다. 끝나면 vi.unstubAllGlobals()로 되돌린다 */
export function captureEvents() {
  const sources: EventSource[] = [];
  const Base = globalThis.EventSource;
  vi.stubGlobal(
    'EventSource',
    class extends Base {
      constructor(...args: ConstructorParameters<typeof EventSource>) {
        super(...args);
        sources.push(this);
      }
    },
  );
  return {
    /** 다른 사람이 바꿨다는 알림(updated) */
    changed(entity: SseEntity, id: string) {
      const event: SseEvent = {
        entity,
        op: 'updated',
        id,
        workspaceId: crypto.randomUUID(),
        at: new Date().toISOString(),
      };
      sources
        .at(-1)
        ?.dispatchEvent(
          new MessageEvent(SSE_EVENT_NAME, { data: JSON.stringify(event) }),
        );
    },
  };
}
