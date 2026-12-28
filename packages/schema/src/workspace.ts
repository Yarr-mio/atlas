import { z } from 'zod';
import { NormalizedEmail } from './auth.ts';
import { PageQuery, pageOf } from './pagination.ts';

/** 팀(워크스페이스) 역할 (테넌시 "역할") */
export const WorkspaceRole = z.enum(['owner', 'admin', 'member']);
export type WorkspaceRole = z.infer<typeof WorkspaceRole>;

/** 초대로 줄 수 있는 역할 (AC-6, guest 폐기) */
export const InviteRole = z.enum(['admin', 'member']);
export type InviteRole = z.infer<typeof InviteRole>;

const NAME_MAX = 80;
const SLUG_MIN = 2;
export const WORKSPACE_SLUG_MAX = 40;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** 앱 경로와 겹치는 주소 (`/w/new`) */
const RESERVED_SLUGS: ReadonlySet<string> = new Set(['new']);

/** 팀 주소 `/w/<slug>`: 소문자 · 숫자 · 하이픈 */
export const WorkspaceSlug = z
  .string()
  .min(SLUG_MIN)
  .max(WORKSPACE_SLUG_MAX)
  .regex(SLUG_PATTERN, '소문자 · 숫자 · 하이픈만 쓸 수 있습니다.')
  .refine((slug) => !RESERVED_SLUGS.has(slug), '쓸 수 없는 주소입니다.');

export const WorkspaceName = z.string().trim().min(1).max(NAME_MAX);

export const WorkspaceSlugParam = z.object({ ws: WorkspaceSlug });
export type WorkspaceSlugParam = z.infer<typeof WorkspaceSlugParam>;

export const CreateWorkspaceInput = z.object({
  name: WorkspaceName,
  slug: WorkspaceSlug,
});
export type CreateWorkspaceInput = z.infer<typeof CreateWorkspaceInput>;

export const UpdateWorkspaceInput = z.object({ name: WorkspaceName });
export type UpdateWorkspaceInput = z.infer<typeof UpdateWorkspaceInput>;

/** 내가 속한 팀 하나와 그 팀에서 내 역할 */
export const WorkspaceSummary = z.object({
  id: z.uuid(),
  slug: z.string(),
  name: z.string(),
  role: WorkspaceRole,
});
export type WorkspaceSummary = z.infer<typeof WorkspaceSummary>;

export const WorkspaceList = z.object({ items: z.array(WorkspaceSummary) });
export type WorkspaceList = z.infer<typeof WorkspaceList>;

export const Member = z.object({
  userId: z.uuid(),
  name: z.string(),
  email: z.string(),
  avatarUrl: z.string().nullable(),
  role: WorkspaceRole,
});
export type Member = z.infer<typeof Member>;

export const MemberList = z.object({ items: z.array(Member) });
export type MemberList = z.infer<typeof MemberList>;

export const MemberParam = z.object({ ws: WorkspaceSlug, userId: z.uuid() });
export type MemberParam = z.infer<typeof MemberParam>;

/** owner는 소유권 이전(workspace.transfer)으로만 바뀐다 */
export const UpdateMemberInput = z.object({ role: InviteRole });
export type UpdateMemberInput = z.infer<typeof UpdateMemberInput>;

const INVITE_EMAILS_MAX = 20;

export const EmailAddress = NormalizedEmail;

/** H04 팀 초대: 이메일 여러 개 + 역할 */
export const CreateEmailInvitesInput = z.object({
  emails: z.array(EmailAddress).min(1).max(INVITE_EMAILS_MAX),
  role: InviteRole,
});
export type CreateEmailInvitesInput = z.infer<typeof CreateEmailInvitesInput>;

/** K04 만료 선택지(일) */
const DAY = 1;
const WEEK_DAYS = 7;
const MONTH_DAYS = 30;
export const INVITE_LINK_EXPIRY_DAYS = [DAY, WEEK_DAYS, MONTH_DAYS] as const;
const MAX_USES_LIMIT = 1000;

export const CreateInviteLinkInput = z.object({
  role: InviteRole,
  expiresInDays: z
    .number()
    .int()
    .refine((days) =>
      INVITE_LINK_EXPIRY_DAYS.some((allowed) => allowed === days),
    ),
  maxUses: z.number().int().min(1).max(MAX_USES_LIMIT).nullable(),
});
export type CreateInviteLinkInput = z.infer<typeof CreateInviteLinkInput>;

export const InviteParam = z.object({ ws: WorkspaceSlug, id: z.uuid() });
export type InviteParam = z.infer<typeof InviteParam>;

/** F05 대기 중인 이메일 초대 */
export const EmailInvite = z.object({
  id: z.uuid(),
  email: z.string(),
  role: InviteRole,
  invitedBy: z.string(),
  expiresAt: z.iso.datetime(),
});
export type EmailInvite = z.infer<typeof EmailInvite>;

/** F05 켜져 있는 초대 링크 */
export const InviteLink = z.object({
  id: z.uuid(),
  role: InviteRole,
  useCount: z.number().int(),
  maxUses: z.number().int().nullable(),
  expiresAt: z.iso.datetime(),
  /** F05 복사할 링크. 암호문이 없는 옛 링크 · 키가 바뀐 링크는 null */
  url: z.string().nullable(),
});
export type InviteLink = z.infer<typeof InviteLink>;

export const InviteOverview = z.object({
  emails: z.array(EmailInvite),
  links: z.array(InviteLink),
});
export type InviteOverview = z.infer<typeof InviteOverview>;

/** K04-1 만든 링크. 뒤에는 F05 목록의 link.url로 다시 복사한다 */
export const CreatedInviteLink = z.object({
  link: InviteLink,
  url: z.string(),
});
export type CreatedInviteLink = z.infer<typeof CreatedInviteLink>;

export const HoldInviteInput = z.object({ token: z.string().min(1) });
export type HoldInviteInput = z.infer<typeof HoldInviteInput>;

/** A03 초대 수락 카드에 보이는 내용 */
export const InvitePreview = z.object({
  workspaceName: z.string(),
  workspaceSlug: z.string(),
  inviterName: z.string(),
  role: InviteRole,
  /** 이메일 초대면 받은 주소, 링크면 null */
  email: z.string().nullable(),
});
export type InvitePreview = z.infer<typeof InvitePreview>;

export const AcceptedInvite = z.object({ workspaceSlug: z.string() });
export type AcceptedInvite = z.infer<typeof AcceptedInvite>;

/** F06 길이 상한(임시) */
export const AGENT_GUIDE_MAX = 8000;

export const AgentGuide = z.object({
  content: z.string(),
  updatedBy: z.string().nullable(),
  updatedAt: z.iso.datetime().nullable(),
});
export type AgentGuide = z.infer<typeof AgentGuide>;

export const UpdateAgentGuideInput = z.object({
  content: z.string().max(AGENT_GUIDE_MAX),
});
export type UpdateAgentGuideInput = z.infer<typeof UpdateAgentGuideInput>;

/** 감사 로그 동작 (B-7). 웨이브마다 늘어나 DB는 text로 둔다 */
export const AuditAction = {
  MemberRoleChange: 'member.role_change',
  MemberRemove: 'member.remove',
  InviteCreate: 'invite.create',
  InviteResend: 'invite.resend',
  InviteRevoke: 'invite.revoke',
  InviteAccept: 'invite.accept',
  InviteLinkCreate: 'invite_link.create',
  InviteLinkRevoke: 'invite_link.revoke',
  AgentGuideUpdate: 'workspace.agent_guide_update',
  AgentGrantCreate: 'agent_grant.create',
  AgentGrantRevoke: 'agent_grant.revoke',
  /** 에이전트가 MCP 쓰기 도구를 불러 성공했다. 어느 도구 · 대상인지는 metadata에 있다 */
  AgentWrite: 'agent.write',
  TrashMove: 'trash.move',
  TrashRestore: 'trash.restore',
  TrashPurge: 'trash.purge',
  /** 30일 정리. 사람이 아니라 actor가 없다(B-7 "시스템") */
  TrashExpire: 'trash.expire',
  VersionRestore: 'version.restore',
  PlanningApproverAdd: 'project.planning_approver_add',
  PlanningApproverRemove: 'project.planning_approver_remove',
  VersionApprove: 'version.approve',
  VersionApprovalRevoke: 'version.approval_revoke',
  RepositoryAdd: 'project.repository_add',
  RepositoryAliasChange: 'project.repository_alias_change',
  RepositoryRemove: 'project.repository_remove',
  RepositoryAppConnect: 'project.repository_app_connect',
  /** 앱 해제 · 레포 제외. GitHub가 알려 온 것이라 actor가 없다 */
  RepositoryAppDisconnect: 'project.repository_app_disconnect',
} as const;
export type AuditAction = (typeof AuditAction)[keyof typeof AuditAction];

export const AuditEntry = z.object({
  id: z.uuid(),
  at: z.iso.datetime(),
  /** 사람이 아닌 기록(시스템)은 null */
  actorName: z.string().nullable(),
  action: z.string(),
  targetLabel: z.string(),
});
export type AuditEntry = z.infer<typeof AuditEntry>;

export const AuditList = pageOf(AuditEntry);
export type AuditList = z.infer<typeof AuditList>;

/** F07 감사 로그 필터: 사람 · 동작 · 기간(from 이상 · to 미만) */
export const AuditLogQuery = PageQuery.extend({
  actor: z.uuid().optional(),
  action: z.enum(AuditAction).optional(),
  from: z.iso.datetime().optional(),
  to: z.iso.datetime().optional(),
});
export type AuditLogQuery = z.infer<typeof AuditLogQuery>;
