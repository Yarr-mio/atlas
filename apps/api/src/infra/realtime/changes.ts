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

/** 버전 행 하나가 바뀜(변경 노트 수정, CD-26). 받는 쪽은 태그를 달 때와 같게 그 문서의 버전을 무효화한다 */
export function documentVersionUpdated(
  projectId: string,
  documentId: string,
  versionId: string,
): Change {
  return {
    entity: SseEntity.enum.document_version,
    op: SseOp.enum.updated,
    id: versionId,
    projectId,
    docId: documentId,
  };
}

/** 기획 문서에 태그를 닮. 받는 쪽은 그 문서의 버전(목록 · 현재 버전 · 머리 표시)을 무효화한다 */
export function documentVersionTagged(
  projectId: string,
  documentId: string,
  versionId: string,
): Change {
  return {
    entity: SseEntity.enum.document_version,
    op: SseOp.enum.created,
    id: versionId,
    projectId,
    docId: documentId,
  };
}

/** 기획 문서를 지난 버전으로 복원함(CD-16). 받는 쪽은 그 문서의 버전(목록 · 현재 버전 · 머리 표시)을 무효화한다 */
export function documentVersionRestored(
  projectId: string,
  documentId: string,
  versionId: string,
): Change {
  return {
    entity: SseEntity.enum.document_version,
    op: SseOp.enum.updated,
    id: versionId,
    projectId,
    docId: documentId,
  };
}

/** 버전 승인 · 승인 취소(CD-32 · CD-33). 받는 쪽은 그 문서의 버전(목록 배지 · 머리 배지)을 무효화한다 */
export function versionApprovalChanged(
  projectId: string,
  documentId: string,
  versionId: string,
  op: SseOp,
): Change {
  return {
    entity: SseEntity.enum.version_approval,
    op,
    id: versionId,
    projectId,
    docId: documentId,
  };
}

/** 프로젝트 기획 문서 승인자 변경(CD-31). 받는 쪽은 프로젝트 승인자와 버전(`승인` 버튼 표시)을 무효화한다 */
export function planningApproverChanged(projectId: string, op: SseOp): Change {
  return {
    entity: SseEntity.enum.planning_approver,
    op,
    id: projectId,
    projectId,
  };
}
