import { z } from 'zod';
import { PlanningWritePolicy } from './mcp.ts';
import { WorkspaceSlugParam } from './workspace.ts';

export const PROJECT_NAME_MAX = 80;

/** 대문자로 시작하는 대문자 · 숫자 2~10자. 이슈 번호 앞에 붙는다(ATLAS-1) */
export const PROJECT_KEY_PATTERN = /^[A-Z][A-Z0-9]{1,9}$/;

export const ProjectKey = z.string().regex(PROJECT_KEY_PATTERN);
export type ProjectKey = z.infer<typeof ProjectKey>;

export const ProjectName = z.string().trim().min(1).max(PROJECT_NAME_MAX);

/** 프로젝트마다 자동으로 생기는 기획 문서 다섯 종류. 순서가 사이드바 순서다(명세 C-1 · C-2) */
export const PlanningKind = z.enum(['prd', 'ia', 'policy', 'flow', 'screens']);
export type PlanningKind = z.infer<typeof PlanningKind>;

export const ProjectParam = WorkspaceSlugParam.extend({
  projectKey: ProjectKey,
});
export type ProjectParam = z.infer<typeof ProjectParam>;

export const Project = z.object({
  id: z.uuid(),
  key: ProjectKey,
  name: z.string(),
  agentDirectEdit: z.boolean(),
  agentPlanningWritePolicy: PlanningWritePolicy,
  createdAt: z.iso.datetime(),
});
export type Project = z.infer<typeof Project>;

export const ProjectList = z.object({ items: z.array(Project) });
export type ProjectList = z.infer<typeof ProjectList>;

export const CreateProjectInput = z.object({
  name: ProjectName,
  key: ProjectKey,
});
export type CreateProjectInput = z.infer<typeof CreateProjectInput>;

/** 키는 만든 뒤 바꾸지 않는다(F08에서 읽기 전용) */
export const UpdateProjectInput = z
  .object({
    name: ProjectName.optional(),
    agentDirectEdit: z.boolean().optional(),
    agentPlanningWritePolicy: PlanningWritePolicy.optional(),
    /** GitHub 브랜치 · PR 이벤트로 이슈 상태를 앞으로 옮긴다(I-8). 지금 값은 레포 목록의 githubApp이 준다 */
    issueAutoTransition: z.boolean().optional(),
  })
  .refine(
    (v) =>
      v.name !== undefined ||
      v.agentDirectEdit !== undefined ||
      v.agentPlanningWritePolicy !== undefined ||
      v.issueAutoTransition !== undefined,
    {
      message:
        'name · agentDirectEdit · agentPlanningWritePolicy · issueAutoTransition 중 하나는 있어야 한다',
    },
  );
export type UpdateProjectInput = z.infer<typeof UpdateProjectInput>;

/** 기획 담당(CD-1 · CD-2) */
export const PlanningOwner = z.object({ id: z.uuid(), name: z.string() });
export type PlanningOwner = z.infer<typeof PlanningOwner>;

export const PlanningDocument = z.object({
  id: z.uuid(),
  kind: PlanningKind,
  /** 문서마다 1명. 담당이 팀에서 빠지면 null */
  owner: PlanningOwner.nullable(),
});
export type PlanningDocument = z.infer<typeof PlanningDocument>;

export const PlanningDocumentList = z.object({
  items: z.array(PlanningDocument),
});
export type PlanningDocumentList = z.infer<typeof PlanningDocumentList>;

export const PlanningDocumentParam = ProjectParam.extend({
  documentId: z.uuid(),
});
export type PlanningDocumentParam = z.infer<typeof PlanningDocumentParam>;

/** 기획 담당 바꾸기(CD-2). 늘 1명이라 해제는 없다 */
export const ChangePlanningOwnerInput = z.object({ userId: z.uuid() });
export type ChangePlanningOwnerInput = z.infer<typeof ChangePlanningOwnerInput>;
