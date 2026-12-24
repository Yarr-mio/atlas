import { type Actor, can } from '@polaris/policy';
import { SseEntity, type SseEvent } from '@polaris/schema';

/** 받는 사람 칸 (엔티티별 무효화 표) */
const Audience = {
  Team: 'team',
  AuditReaders: 'audit_readers',
  Self: 'self',
} as const;
type Audience = (typeof Audience)[keyof typeof Audience];

const AUDIENCE: Record<SseEntity, Audience> = {
  [SseEntity.enum.workspace]: Audience.Team,
  [SseEntity.enum.workspace_agent_guide]: Audience.Team,
  [SseEntity.enum.membership]: Audience.Team,
  [SseEntity.enum.invite]: Audience.Team,
  [SseEntity.enum.project]: Audience.Team,
  [SseEntity.enum.audit_log]: Audience.AuditReaders,
  [SseEntity.enum.user_preference]: Audience.Self,
  [SseEntity.enum.projection]: Audience.Team,
  [SseEntity.enum.trash]: Audience.Team,
  [SseEntity.enum.document_version]: Audience.Team,
  [SseEntity.enum.version_approval]: Audience.Team,
  [SseEntity.enum.planning_approver]: Audience.Team,
  [SseEntity.enum.qa_case]: Audience.Team,
  [SseEntity.enum.qa_bug]: Audience.Team,
  [SseEntity.enum.qa_incident]: Audience.Team,
  [SseEntity.enum.inbox_item]: Audience.Self,
  [SseEntity.enum.comment]: Audience.Team,
  [SseEntity.enum.project_repository]: Audience.Team,
  [SseEntity.enum.dev_doc]: Audience.Team,
  [SseEntity.enum.dev_doc_history]: Audience.Team,
  [SseEntity.enum.document_proposal]: Audience.Team,
  [SseEntity.enum.issue]: Audience.Team,
};

/** 스트림을 연 사람 (그 팀의 역할 포함) */
export interface Viewer extends Actor {
  userId: string;
}

/** 본인만 받는 엔티티의 id는 사용자 id다 */
export function canReceive(viewer: Viewer, event: SseEvent): boolean {
  switch (AUDIENCE[event.entity]) {
    case Audience.Team:
      return true;
    case Audience.AuditReaders:
      return can(viewer, 'audit.read', { workspaceId: viewer.workspaceId });
    case Audience.Self:
      return event.id === viewer.userId;
  }
}
