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

/** 버전 행 하나가 바뀜(변경 노트 수정 CD-26 · 복원 CD-16). 받는 쪽은 태그를 달 때와 같게 그 문서의 버전을 무효화한다 */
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

/** 버그 리포트가 생기거나 바뀜, 받는 쪽은 그 프로젝트의 리포트 목록을 무효화 */
export function qaBugChanged(
  projectId: string,
  bugId: string,
  op: typeof SseOp.enum.created | typeof SseOp.enum.updated,
): Change {
  return {
    entity: SseEntity.enum.qa_bug,
    op,
    id: bugId,
    projectId,
  };
}

/** 장애 리포트 생성과 수정, 받는 쪽은 그 프로젝트의 장애 리포트 무효화 */
export function qaIncidentChanged(
  projectId: string,
  incidentId: string,
  op: typeof SseOp.enum.created | typeof SseOp.enum.updated,
): Change {
  return {
    entity: SseEntity.enum.qa_incident,
    op,
    id: incidentId,
    projectId,
  };
}

/** QA 건이 생기거나 바뀜. 받는 쪽은 그 프로젝트의 QA 목록 · 상세를 무효화한다 */
export function qaCaseChanged(
  projectId: string,
  qaCaseId: string,
  op: typeof SseOp.enum.created | typeof SseOp.enum.updated,
): Change {
  return {
    entity: SseEntity.enum.qa_case,
    op,
    id: qaCaseId,
    projectId,
  };
}

/** 문서 댓글 대화가 생기거나 바뀜(CM-1 ~ 4). 받는 쪽은 그 문서의 댓글을 무효화한다 */
export function commentChanged(
  projectId: string,
  documentId: string,
  threadId: string,
  op: SseOp,
): Change {
  return {
    entity: SseEntity.enum.comment,
    op,
    id: threadId,
    projectId,
    docId: documentId,
  };
}

/** 받은함 행이 생기거나 해결됨(알림 노트 4절). 본인만 받으므로 id는 받는 사람의 사용자 id다 */
export function inboxItemChanged(recipientId: string, op: SseOp): Change {
  return { entity: SseEntity.enum.inbox_item, op, id: recipientId };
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

/** 프로젝트 레포 등록 · 별칭 변경 · 해제(D-13). 받는 쪽은 레포 목록과 개발 문서 트리를 무효화한다 */
export function projectRepositoryChanged(
  projectId: string,
  repositoryId: string,
  op: SseOp,
): Change {
  return {
    entity: SseEntity.enum.project_repository,
    op,
    id: repositoryId,
    projectId,
  };
}

/** 브랜치 폴더 · 개발 문서가 생기거나 바뀜. 받는 쪽은 그 프로젝트의 개발 문서 트리와 문서 머리를 무효화한다 */
export function devDocChanged(
  projectId: string,
  id: string,
  op: SseOp,
): Change {
  return { entity: SseEntity.enum.dev_doc, op, id, projectId };
}

/** 개발 문서 본문을 저장함(L2 이력이 생겼을 수 있음). 받는 쪽은 개발 문서 이력을 무효화한다 */
export function devDocHistoryAdded(
  projectId: string,
  documentId: string,
): Change {
  return {
    entity: SseEntity.enum.dev_doc_history,
    op: SseOp.enum.updated,
    id: documentId,
    projectId,
    docId: documentId,
  };
}

/** 사용자 설정이 바뀜. 본인만 받으므로 id는 사용자 id다. 받는 쪽은 내 설정을 무효화한다 */
export function userPreferenceChanged(userId: string): Change {
  return {
    entity: SseEntity.enum.user_preference,
    op: SseOp.enum.updated,
    id: userId,
  };
}

/** 이슈 · 라벨이 바뀌면 그 팀의 이슈 쿼리를 다시 읽는다(W13). id는 이슈 또는 라벨 id */
export function issueChanged(projectId: string, id: string, op: SseOp): Change {
  return { entity: SseEntity.enum.issue, op, id, projectId };
}

/** 기획 문서 에이전트 제안이 생기거나 처리됨(W14-05). 받는 쪽은 그 문서의 제안 목록을 무효화한다 */
export function documentProposalChanged(
  projectId: string,
  documentId: string,
  proposalId: string,
  op: SseOp,
): Change {
  return {
    entity: SseEntity.enum.document_proposal,
    op,
    id: proposalId,
    projectId,
    docId: documentId,
  };
}
