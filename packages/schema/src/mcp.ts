import { z } from 'zod';
import { WorkspaceSlugParam } from './workspace.ts';

/** MCP 원격 Streamable HTTP 경로 */
export const MCP_PATH = '/mcp';

/** RFC 9728 Protected Resource Metadata 경로 */
export const OAUTH_PROTECTED_RESOURCE_PATH =
  '/.well-known/oauth-protected-resource';

/** RFC 8414 Authorization Server Metadata 경로 */
export const OAUTH_AUTH_SERVER_METADATA_PATH =
  '/.well-known/oauth-authorization-server';

export const OAUTH_REGISTER_PATH = '/oauth/register';
export const OAUTH_AUTHORIZE_PATH = '/oauth/authorize';
export const OAUTH_TOKEN_PATH = '/oauth/token';
export const OAUTH_REVOKE_PATH = '/oauth/revoke';

export const AGENT_GRANT_NAME_MAX = 80;
export const AGENT_GRANT_DEFAULT_EXPIRY_DAYS = 90;
export const AGENT_GRANT_MAX_EXPIRY_DAYS = 365;
export const AGENT_GRANT_PROJECTS_MAX = 100;
export const OAUTH_CODE_CHALLENGE_MIN = 43;
export const OAUTH_CODE_CHALLENGE_MAX = 128;
export const OAUTH_STATE_MAX = 512;

/** 에이전트 자격 종류: 개인 토큰(PAT) 또는 OAuth 2.1 */
export const AgentGrantType = z.enum(['pat', 'oauth']);
export type AgentGrantType = z.infer<typeof AgentGrantType>;

/** 에이전트 토큰 범위. 최종 권한 = can() ∩ scopes ∩ projectIds */
export const AgentScope = z.enum([
  'read',
  'propose',
  'write',
  'comment',
  // eslint-disable-next-line polaris/zod-naming -- docs/mcp.md OAuth 스코프 표기 유지
  'issue:write',
  // eslint-disable-next-line polaris/zod-naming -- docs/mcp.md OAuth 스코프 표기 유지
  'qa:write',
]);
export type AgentScope = z.infer<typeof AgentScope>;

/** 프로젝트별 기획 문서 AI 쓰기 정책 (4단 세그먼트) */
export const PlanningWritePolicy = z.enum([
  'propose_all',
  'propose_edits',
  'propose_creates',
  'direct_all',
]);
export type PlanningWritePolicy = z.infer<typeof PlanningWritePolicy>;

export const AgentGrantName = z
  .string()
  .trim()
  .min(1)
  .max(AGENT_GRANT_NAME_MAX);

export const AgentGrantScopes = z
  .array(AgentScope)
  .min(1)
  .refine((scopes) => new Set(scopes).size === scopes.length, {
    message: '중복된 스코프가 있습니다.',
  });

export const AgentGrantProjectIds = z
  .array(z.uuid())
  .max(AGENT_GRANT_PROJECTS_MAX)
  .refine((ids) => new Set(ids).size === ids.length, {
    message: '중복된 프로젝트가 있습니다.',
  });

export const AgentGrantParam = WorkspaceSlugParam.extend({
  id: z.uuid(),
});
export type AgentGrantParam = z.infer<typeof AgentGrantParam>;

/** PAT 발급 요청. projectIds가 비어 있으면 팀 전체 프로젝트 허용 */
export const CreateAgentGrantInput = z.object({
  name: AgentGrantName,
  scopes: AgentGrantScopes,
  projectIds: AgentGrantProjectIds.default([]),
  expiresInDays: z
    .number()
    .int()
    .min(1)
    .max(AGENT_GRANT_MAX_EXPIRY_DAYS)
    .default(AGENT_GRANT_DEFAULT_EXPIRY_DAYS),
});
export type CreateAgentGrantInput = z.infer<typeof CreateAgentGrantInput>;

export const AgentGrantSummary = z.object({
  id: z.uuid(),
  grantType: AgentGrantType,
  name: z.string(),
  clientName: z.string().nullable(),
  scopes: z.array(AgentScope),
  projectIds: z.array(z.uuid()),
  expiresAt: z.iso.datetime(),
  lastUsedAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
});
export type AgentGrantSummary = z.infer<typeof AgentGrantSummary>;

export const CreatedAgentGrant = z.object({
  grant: AgentGrantSummary,
  /** 발급 직후 1회만 반환. DB에는 해시만 저장한다 */
  token: z.string().min(1),
});
export type CreatedAgentGrant = z.infer<typeof CreatedAgentGrant>;

export const AgentGrantList = z.object({
  items: z.array(AgentGrantSummary),
});
export type AgentGrantList = z.infer<typeof AgentGrantList>;

export const McpContextProject = z.object({
  id: z.uuid(),
  key: z.string(),
  name: z.string(),
  planningWritePolicy: PlanningWritePolicy,
  effectivePlanningWritePolicy: PlanningWritePolicy,
});
export type McpContextProject = z.infer<typeof McpContextProject>;

export const McpContextOutput = z.object({
  user: z.object({
    id: z.uuid(),
    name: z.string(),
  }),
  workspace: z.object({
    id: z.uuid(),
    slug: z.string(),
    name: z.string(),
    role: z.string(),
  }),
  grant: z.object({
    id: z.uuid(),
    grantType: AgentGrantType,
    clientName: z.string().nullable(),
    scopes: z.array(AgentScope),
    restrictedToProjects: z.boolean(),
  }),
  agentGuide: z.object({
    content: z.string(),
    updatedAt: z.iso.datetime().nullable(),
  }),
  projects: z.array(McpContextProject),
  guidance: z.array(z.string()),
});
export type McpContextOutput = z.infer<typeof McpContextOutput>;

/** OAuth 2.1 클라이언트 등록 방식 */
export const OAuthClientKind = z.enum(['cimd', 'dcr', 'static']);
export type OAuthClientKind = z.infer<typeof OAuthClientKind>;

const LOOPBACK_HOSTS: ReadonlySet<string> = new Set([
  '127.0.0.1',
  'localhost',
  '[::1]',
]);

/** 사용자 자신의 컴퓨터로만 돌아오는 주소인지. `URL.hostname`을 넣는다 */
export function isLoopbackHost(hostname: string): boolean {
  return LOOPBACK_HOSTS.has(hostname.toLowerCase());
}

/** OAuth 2.1 동의 화면 결정 */
export const OAuthConsentDecision = z.enum(['approve', 'deny']);
export type OAuthConsentDecision = z.infer<typeof OAuthConsentDecision>;

export const AgentGrantProjectRef = z.object({
  id: z.uuid(),
  key: z.string(),
  name: z.string(),
});
export type AgentGrantProjectRef = z.infer<typeof AgentGrantProjectRef>;

export const MyAgentGrantSummary = AgentGrantSummary.extend({
  workspace: z.object({
    id: z.uuid(),
    slug: z.string(),
    name: z.string(),
  }),
  projects: z.array(AgentGrantProjectRef),
});
export type MyAgentGrantSummary = z.infer<typeof MyAgentGrantSummary>;

export const MyAgentGrantList = z.object({
  items: z.array(MyAgentGrantSummary),
});
export type MyAgentGrantList = z.infer<typeof MyAgentGrantList>;

export const OAuthConsentWorkspace = z.object({
  id: z.uuid(),
  slug: z.string(),
  name: z.string(),
  role: z.string(),
  projects: z.array(AgentGrantProjectRef),
});
export type OAuthConsentWorkspace = z.infer<typeof OAuthConsentWorkspace>;

export const OAuthConsentContext = z.object({
  client: z.object({
    clientId: z.string(),
    clientName: z.string(),
    clientUri: z.string().nullable(),
    logoUri: z.string().nullable(),
    verified: z.boolean(),
    kind: OAuthClientKind,
  }),
  user: z.object({
    id: z.uuid(),
    name: z.string(),
    email: z.string(),
  }),
  requestedScopes: z.array(AgentScope),
  resource: z.string(),
  redirectUri: z.string(),
  state: z.string().nullable(),
  codeChallenge: z.string(),
  workspaces: z.array(OAuthConsentWorkspace),
});
export type OAuthConsentContext = z.infer<typeof OAuthConsentContext>;

export const OAuthConsentDecisionInput = z
  .object({
    decision: OAuthConsentDecision,
    clientId: z.string().min(1),
    redirectUri: z.string().min(1),
    state: z.string().max(OAUTH_STATE_MAX).nullable().optional(),
    codeChallenge: z
      .string()
      .min(OAUTH_CODE_CHALLENGE_MIN)
      .max(OAUTH_CODE_CHALLENGE_MAX),
    resource: z.string().min(1),
    workspaceSlug: z.string().min(1).optional(),
    projectIds: AgentGrantProjectIds.default([]),
    scopes: AgentGrantScopes.optional(),
  })
  .refine(
    (input) =>
      input.decision === OAuthConsentDecision.enum.deny ||
      (input.workspaceSlug !== undefined && input.scopes !== undefined),
    {
      message: '허용 시 팀과 권한을 하나 이상 선택해야 합니다.',
    },
  );
export type OAuthConsentDecisionInput = z.infer<
  typeof OAuthConsentDecisionInput
>;

export const OAuthConsentDecisionResponse = z.object({
  redirectTo: z.string().min(1),
});
export type OAuthConsentDecisionResponse = z.infer<
  typeof OAuthConsentDecisionResponse
>;

export const OAuthSwitchAccountInput = z.object({
  returnTo: z.string().min(1),
});
export type OAuthSwitchAccountInput = z.infer<typeof OAuthSwitchAccountInput>;

export const OAuthSwitchAccountResponse = z.object({
  redirectTo: z.string().min(1),
});
export type OAuthSwitchAccountResponse = z.infer<
  typeof OAuthSwitchAccountResponse
>;
