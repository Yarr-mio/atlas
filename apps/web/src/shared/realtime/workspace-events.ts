import { SSE_EVENT_NAME, SseEntity, SseEvent } from '@polaris/schema';
import type { QueryClient } from '@tanstack/react-query';
import { meKeys, wsKeys } from '@/shared/query/keys';
import { notifyDocumentSaved } from '@/shared/realtime/document-saves';
import { INVALIDATION } from '@/shared/realtime/invalidation';
import { InvalidationBatch } from '@/shared/realtime/invalidation-batch';

/** EventSource.CLOSED: 서버가 200이 아닌 응답(팀에서 빠짐 등)을 주면 다시 붙지 않고 닫힌다 */
const CLOSED = 2;

/** 테스트가 가짜로 바꿔 끼울 수 있는 EventSource 모양 */
export interface EventSourceLike {
  readonly readyState: number;
  addEventListener(type: string, listener: (event: Event) => void): void;
  removeEventListener(type: string, listener: (event: Event) => void): void;
}

export interface WorkspaceEventsOptions {
  source: EventSourceLike;
  ws: string;
  client: QueryClient;
  onAccessLost: () => void;
}

function announceSave({ entity, docId }: SseEvent): void {
  if (entity === SseEntity.enum.projection && docId !== undefined) {
    notifyDocumentSaved(docId);
  }
}

/**
 * 팀 SSE → 쿼리 무효화 (ST-12 ~ ST-14) · 문서 저장 알림. 놓친 이벤트는 받지 않으므로 다시 열리면 팀 · 내 데이터를 전부 무효화한다.
 * 돌려준 함수는 듣기를 멈춘다(연결 닫기는 부른 쪽)
 */
export function listenWorkspaceEvents({
  source,
  ws,
  client,
  onAccessLost,
}: WorkspaceEventsOptions): () => void {
  const batch = new InvalidationBatch(client);
  let opened = false;

  const onChange = (message: Event) => {
    if (
      !(message instanceof MessageEvent) ||
      typeof message.data !== 'string'
    ) {
      return;
    }
    const parsed = SseEvent.safeParse(JSON.parse(message.data));
    if (parsed.success) {
      batch.add(INVALIDATION[parsed.data.entity](parsed.data, ws));
      announceSave(parsed.data);
    }
  };
  const onOpen = () => {
    if (opened) {
      batch.add([wsKeys.all(ws), meKeys.all]);
    }
    opened = true;
  };
  const onError = () => {
    if (source.readyState === CLOSED) {
      onAccessLost();
    }
  };

  source.addEventListener(SSE_EVENT_NAME, onChange);
  source.addEventListener('open', onOpen);
  source.addEventListener('error', onError);
  return () => {
    batch.cancel();
    source.removeEventListener(SSE_EVENT_NAME, onChange);
    source.removeEventListener('open', onOpen);
    source.removeEventListener('error', onError);
  };
}
