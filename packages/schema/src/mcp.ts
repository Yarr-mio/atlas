import { z } from 'zod';
import { WorkspaceSlugParam } from './workspace.ts';

/** MCP 원격 Streamable HTTP 경로 */
export const MCP_PATH = '/mcp';

/** RFC 9728 Protected Resource Metadata 경로 */
export const OAUTH_PROTECTED_RESOURCE_PATH =
  '/.well-known/oauth-protected-resource';

export const AGENT_GRANT_NAME_MAX = 80;
export const AGENT_GRANT_DEFAULT_EXPIRY_DAYS = 90;
export const AGENT_GRANT_MAX_EXPIRY_DAYS = 365;
export const AGENT_GRANT_PROJECTS_MAX = 100;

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
