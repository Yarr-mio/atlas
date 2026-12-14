import { SseEntity, SseOp } from '@polaris/schema';
import type { Change } from '@/infra/realtime/realtime-bus.ts';

/** 감사 로그 행이 더해짐. 받는 쪽은 목록 전체를 무효화하므로 id는 팀 id로 둔다 */
export function auditLogAdded(workspaceId: string): Change {
  return {
    entity: SseEntity.enum.audit_log,
    op: SseOp.enum.created,
    id: workspaceId,
  };
}

/** 문서 저장 · 투영 완료. 받는 쪽은 그 프로젝트의 연결 · 재검토 · 검색을 무효화한다 */
export function projectionUpdated(
  projectId: string,
  documentId: string,
): Change {
  return {
    entity: SseEntity.enum.projection,
    op: SseOp.enum.updated,
    id: documentId,
    projectId,
    docId: documentId,
  };
}
