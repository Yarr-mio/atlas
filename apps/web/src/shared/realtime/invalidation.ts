import type { SseEntity, SseEvent } from '@polaris/schema';
import type { QueryKey } from '@tanstack/react-query';
import { meKeys, wsKeys } from '@/shared/query/keys';

/** 이벤트 하나 → 무효화할 키 앞부분 (ST-13). ws는 연결을 연 팀 주소 */
export type Invalidation = (event: SseEvent, ws: string) => QueryKey[];

/** 저장으로 내용 해시가 바뀌면 머리의 "변경 중"도 다시 그린다(무효화 표 document_version) */
function versionsOf(docId: string | undefined, ws: string): QueryKey[] {
  return docId === undefined ? [] : [wsKeys.versions(ws, docId)];
}

/**
 * 엔티티별 무효화 표 (ST-12). Record라서 enum에 엔티티를 더하면 행이 없을 때 타입 검사가 실패한다.
 * me.permissions(내 역할)는 팀 요약(detail)과 앱 틀의 내 팀 목록(me.workspaces)에 들어 있다.
 * project(P)의 이슈 자동 전환 설정은 레포 목록이 준다.
 * project(P)는 화면이 프로젝트 키로 읽으므로 projects 앞부분으로 상세까지 무효화한다
 */
export const INVALIDATION: Record<SseEntity, Invalidation> = {
  workspace: (_event, ws) => [wsKeys.detail(ws), meKeys.workspaces],
  workspace_agent_guide: (_event, ws) => [wsKeys.agentGuide(ws)],
  /** 팀에서 빠진 사람이 맡던 기획 문서는 담당이 비므로 기획 문서 목록(projects 아래)도 다시 읽는다 */
  membership: (_event, ws) => [
    wsKeys.members(ws),
    wsKeys.detail(ws),
    meKeys.workspaces,
    wsKeys.projects(ws),
  ],
  invite: (_event, ws) => [wsKeys.invites(ws), wsKeys.members(ws)],
  project: (_event, ws) => [wsKeys.projects(ws), wsKeys.repositories(ws)],
  audit_log: (_event, ws) => [wsKeys.audit(ws)],
  user_preference: (_event, ws) => [wsKeys.preferences(ws)],
  projection: ({ projectId, docId }, ws) => [
    ...(projectId === undefined
      ? []
      : [
          wsKeys.links(ws, projectId),
          wsKeys.review(ws, projectId),
          wsKeys.devStatus(ws, projectId),
        ]),
    wsKeys.search(ws),
    ...versionsOf(docId, ws),
  ],
  issue: (_event, ws) => [wsKeys.issues(ws)],
  /**
   * 개발 문서는 휴지통 옮기기 · 되살리기 · 완전 삭제로 트리 · 머리가 바뀐다(W13-fix1).
   * 이슈도 휴지통에 넣으면 다른 사람의 보드 · 목록에서 빠진다(#307 리뷰 권함)
   */
  trash: (_event, ws) => [
    wsKeys.trash(ws),
    wsKeys.devDocs(ws),
    wsKeys.allDevStatus(ws),
    wsKeys.search(ws),
    wsKeys.issues(ws),
  ],
  document_version: ({ docId }, ws) => versionsOf(docId, ws),
  version_approval: ({ docId }, ws) => versionsOf(docId, ws),
  planning_approver: (_event, ws) => [
    wsKeys.projects(ws),
    wsKeys.allVersions(ws),
  ],
  qa_case: ({ projectId }, ws) =>
    projectId === undefined
      ? []
      : [wsKeys.qaCases(ws, projectId), wsKeys.qaTasks(ws, projectId)],
  /** QA 건 목록의 열린 버그 수와 완료 조건도 다시 읽음 */
  qa_bug: ({ projectId }, ws) =>
    projectId === undefined
      ? []
      : [
          wsKeys.qaBugs(ws, projectId),
          wsKeys.qaCases(ws, projectId),
          wsKeys.qaTasks(ws, projectId),
        ],
  qa_incident: ({ projectId }, ws) =>
    projectId === undefined ? [] : [wsKeys.qaIncidents(ws, projectId)],
  inbox_item: (_event, ws) => [wsKeys.inbox(ws)],
  comment: ({ docId }, ws) =>
    docId === undefined ? [] : [wsKeys.comments(ws, docId)],
  project_repository: (_event, ws) => [
    wsKeys.repositories(ws),
    wsKeys.devDocs(ws),
  ],
  /** 이름 · 상태 · 휴지통이 바뀌면 기획 항목에 이은 개발 문서도 다시 읽는다(CD-6) */
  dev_doc: (_event, ws) => [wsKeys.devDocs(ws), wsKeys.allDevStatus(ws)],
  dev_doc_history: (_event, ws) => [wsKeys.devDocHistories(ws)],
  document_proposal: ({ docId }, ws) =>
    docId === undefined ? [] : [wsKeys.proposals(ws, docId)],
};
