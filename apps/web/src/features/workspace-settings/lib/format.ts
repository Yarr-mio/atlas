import { AuditAction, WORKSPACE_SLUG_MAX } from '@polaris/schema';
import { calendarDays } from '@/shared/time';

const PAD = 2;

/** F05 만료 칸: "7일 후" · "오늘" · "만료됨". 보는 사람의 달력 날짜로 센다 */
export function expiryLabel(expiresAt: string, now: Date): string {
  const expires = new Date(expiresAt);
  if (expires.getTime() <= now.getTime()) {
    return '만료됨';
  }
  const days = calendarDays(now, expires);
  return days === 0 ? '오늘' : `${days}일 후`;
}

const pad = (value: number) => String(value).padStart(PAD, '0');

/** F07 시각 칸: "11-24 10:12" (보는 사람의 시간대) */
export function auditTime(at: string): string {
  const date = new Date(at);
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const AUDIT_ACTION_LABEL: Readonly<Record<AuditAction, string>> = {
  [AuditAction.MemberRoleChange]: '팀 역할 변경',
  [AuditAction.MemberRemove]: '멤버 내보내기',
  [AuditAction.InviteCreate]: '이메일 초대',
  [AuditAction.InviteResend]: '초대 다시 보내기',
  [AuditAction.InviteRevoke]: '초대 취소',
  [AuditAction.InviteAccept]: '초대 수락',
  [AuditAction.InviteLinkCreate]: '초대 링크 만들기',
  [AuditAction.InviteLinkRevoke]: '초대 링크 끄기',
  [AuditAction.AgentGuideUpdate]: '에이전트 지침 변경',
  [AuditAction.AgentGrantCreate]: '에이전트 토큰 발급',
  [AuditAction.AgentGrantRevoke]: '에이전트 토큰 폐기',
  [AuditAction.AgentWrite]: '에이전트로 쓰기',
  [AuditAction.TrashMove]: '휴지통으로 이동',
  [AuditAction.TrashRestore]: '휴지통에서 복원',
  [AuditAction.TrashPurge]: '영구 삭제',
  [AuditAction.TrashExpire]: '30일 지나 자동 삭제',
  [AuditAction.VersionRestore]: '버전 복원',
  [AuditAction.PlanningApproverAdd]: '기획 문서 승인자 추가',
  [AuditAction.PlanningApproverRemove]: '기획 문서 승인자 빼기',
  [AuditAction.VersionApprove]: '버전 승인',
  [AuditAction.VersionApprovalRevoke]: '버전 승인 취소',
  [AuditAction.RepositoryAdd]: '레포 연결',
  [AuditAction.RepositoryAliasChange]: '레포 별칭 변경',
  [AuditAction.RepositoryRemove]: '레포 연결 해제',
  [AuditAction.RepositoryAppConnect]: 'GitHub App 연결',
  [AuditAction.RepositoryAppDisconnect]: 'GitHub App 연결 끊김',
};

const isAuditAction = (action: string): action is AuditAction =>
  Object.hasOwn(AUDIT_ACTION_LABEL, action);

/** 모르는 동작(뒤 웨이브에서 늘어남)은 코드 그대로 */
export function auditActionLabel(action: string): string {
  return isAuditAction(action) ? AUDIT_ACTION_LABEL[action] : action;
}

/** 팀 이름 → 주소 제안. 영문 · 숫자만 남기고, 남는 게 없으면 빈 값 */
export function suggestSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, WORKSPACE_SLUG_MAX);
}
