import {
  SSE_EVENT_NAME,
  SseEntity,
  type SseEvent,
  SseOp,
} from '@polaris/schema';
import { QueryClient, type QueryKey } from '@tanstack/react-query';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type Mock,
  vi,
} from 'vitest';
import { onDocumentSaved } from '@/shared/realtime/document-saves';
import { INVALIDATION_BATCH_MS } from '@/shared/realtime/invalidation-batch';
import {
  type EventSourceLike,
  listenWorkspaceEvents,
} from '@/shared/realtime/workspace-events';

const WS = 'polaris';
const WORKSPACE_ID = '0192f0a0-0000-7000-8000-000000000001';
const PROJECT_ID = '0192f0a0-0000-7000-8000-000000000002';
const DOC_ID = '0192f0a0-0000-7000-8000-000000000003';
const OPEN = 1;
const CLOSED = 2;

class FakeSource extends EventTarget implements EventSourceLike {
  readyState = OPEN;

  emit(event: Partial<SseEvent> & Pick<SseEvent, 'entity'>): void {
    const full: SseEvent = {
      op: SseOp.enum.updated,
      id: WORKSPACE_ID,
      workspaceId: WORKSPACE_ID,
      at: new Date().toISOString(),
      ...event,
    };
    this.dispatchEvent(
      new MessageEvent(SSE_EVENT_NAME, { data: JSON.stringify(full) }),
    );
  }
}

let source: FakeSource;
let invalidated: QueryKey[];
let onAccessLost: Mock<() => void>;

beforeEach(() => {
  vi.useFakeTimers();
  source = new FakeSource();
  const client = new QueryClient();
  invalidated = [];
  vi.spyOn(client, 'invalidateQueries').mockImplementation((filters) => {
    invalidated.push(filters?.queryKey ?? []);
    return Promise.resolve();
  });
  onAccessLost = vi.fn<() => void>();
  listenWorkspaceEvents({ source, ws: WS, client, onAccessLost });
});

afterEach(() => {
  vi.useRealTimers();
});

const EXPECTED: Record<SseEntity, QueryKey[]> = {
  workspace: [
    ['ws', WS, 'detail'],
    ['me', 'workspaces'],
  ],
  workspace_agent_guide: [['ws', WS, 'agent-guide']],
  membership: [
    ['ws', WS, 'members'],
    ['ws', WS, 'detail'],
    ['me', 'workspaces'],
    ['ws', WS, 'projects'],
  ],
  invite: [
    ['ws', WS, 'invites'],
    ['ws', WS, 'members'],
  ],
  project: [
    ['ws', WS, 'projects'],
    ['ws', WS, 'repositories'],
  ],
  audit_log: [['ws', WS, 'audit']],
  user_preference: [['ws', WS, 'me', 'preferences']],
  projection: [
    ['ws', WS, 'links', PROJECT_ID],
    ['ws', WS, 'review', PROJECT_ID],
    ['ws', WS, 'dev-status', PROJECT_ID],
    ['ws', WS, 'search'],
    ['ws', WS, 'versions', DOC_ID],
  ],
  issue: [['ws', WS, 'issues']],
  trash: [
    ['ws', WS, 'trash'],
    ['ws', WS, 'dev-docs'],
    ['ws', WS, 'dev-status'],
    ['ws', WS, 'search'],
    ['ws', WS, 'issues'],
  ],
  document_version: [['ws', WS, 'versions', DOC_ID]],
  version_approval: [['ws', WS, 'versions', DOC_ID]],
  planning_approver: [
    ['ws', WS, 'projects'],
    ['ws', WS, 'versions'],
  ],
  qa_case: [
    ['ws', WS, 'qa-cases', PROJECT_ID],
    ['ws', WS, 'qa-tasks', PROJECT_ID],
  ],
  qa_bug: [
    ['ws', WS, 'qa-bugs', PROJECT_ID],
    ['ws', WS, 'qa-cases', PROJECT_ID],
    ['ws', WS, 'qa-tasks', PROJECT_ID],
  ],
  qa_incident: [['ws', WS, 'qa-incidents', PROJECT_ID]],
  inbox_item: [['ws', WS, 'me', 'inbox']],
  comment: [['ws', WS, 'comments', DOC_ID]],
  project_repository: [
    ['ws', WS, 'repositories'],
    ['ws', WS, 'dev-docs'],
  ],
  dev_doc: [
    ['ws', WS, 'dev-docs'],
    ['ws', WS, 'dev-status'],
  ],
  dev_doc_history: [['ws', WS, 'dev-doc-history']],
  document_proposal: [['ws', WS, 'proposals', DOC_ID]],
};

describe('SSE 이벤트 → 쿼리 무효화', () => {
  it.each(SseEntity.options)('%s 이벤트 하나 → 표의 키', (entity) => {
    source.emit({ entity, projectId: PROJECT_ID, docId: DOC_ID });
    vi.advanceTimersByTime(INVALIDATION_BATCH_MS);
    expect(invalidated).toEqual(EXPECTED[entity]);
  });

  it('100ms 안에 온 이벤트는 모아 중복 없이 한 번에 무효화한다', () => {
    source.emit({ entity: SseEntity.enum.invite });
    source.emit({ entity: SseEntity.enum.membership });
    source.emit({ entity: SseEntity.enum.invite });
    vi.advanceTimersByTime(INVALIDATION_BATCH_MS - 1);
    expect(invalidated).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(invalidated).toEqual([
      ['ws', WS, 'invites'],
      ['ws', WS, 'members'],
      ['ws', WS, 'detail'],
      ['me', 'workspaces'],
      ['ws', WS, 'projects'],
    ]);
  });

  it('처음 열릴 때는 그대로, 다시 열리면 팀 · 내 데이터 전체를 무효화한다', () => {
    source.dispatchEvent(new Event('open'));
    vi.advanceTimersByTime(INVALIDATION_BATCH_MS);
    expect(invalidated).toEqual([]);
    source.dispatchEvent(new Event('open'));
    vi.advanceTimersByTime(INVALIDATION_BATCH_MS);
    expect(invalidated).toEqual([['ws', WS], ['me']]);
  });

  it('연결이 닫히면(팀에서 빠짐) 알린다. 다시 붙는 중이면 알리지 않는다', () => {
    source.dispatchEvent(new Event('error'));
    expect(onAccessLost).not.toHaveBeenCalled();
    source.readyState = CLOSED;
    source.dispatchEvent(new Event('error'));
    expect(onAccessLost).toHaveBeenCalledOnce();
  });
});

describe('SSE 이벤트 → 문서 저장 알림', () => {
  it('projection 이벤트만 그 문서의 저장으로 알린다', () => {
    const saved = vi.fn<() => void>();
    const stop = onDocumentSaved(DOC_ID, saved);
    source.emit({ entity: SseEntity.enum.document_version, docId: DOC_ID });
    expect(saved).not.toHaveBeenCalled();
    source.emit({ entity: SseEntity.enum.projection, docId: DOC_ID });
    expect(saved).toHaveBeenCalledOnce();

    stop();
    source.emit({ entity: SseEntity.enum.projection, docId: DOC_ID });
    expect(saved).toHaveBeenCalledOnce();
  });
});
