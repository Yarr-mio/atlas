import { type AgentScope, PlanningWritePolicy } from '@polaris/schema';
import { z } from 'zod';

/** project.settings(jsonb)에 두는 원본 값. 없는 칸은 기본값으로 읽는다 */
const RawProjectSettings = z.object({
  agentDirectEdit: z.boolean().catch(false).optional(),
  agentPlanningWritePolicy: PlanningWritePolicy.optional().catch(undefined),
  issueAutoTransition: z.boolean().optional().catch(undefined),
});

export interface ProjectSettings {
  agentPlanningWritePolicy: PlanningWritePolicy;
  agentDirectEdit: boolean;
  issueAutoTransition: boolean;
}

export function readProjectSettings(value: unknown): ProjectSettings {
  const object = typeof value === 'object' && value !== null ? value : {};
  const parsed = RawProjectSettings.safeParse(object);
  const raw = parsed.success ? parsed.data : {};
  const agentPlanningWritePolicy: PlanningWritePolicy =
    raw.agentPlanningWritePolicy ??
    (raw.agentDirectEdit === true
      ? PlanningWritePolicy.enum.direct_all
      : PlanningWritePolicy.enum.propose_edits);
  return {
    agentPlanningWritePolicy,
    agentDirectEdit:
      agentPlanningWritePolicy === PlanningWritePolicy.enum.direct_all ||
      agentPlanningWritePolicy === PlanningWritePolicy.enum.propose_creates,
    issueAutoTransition: raw.issueAutoTransition ?? true,
  };
}

/**
 * 교집합 우선순위: 더 엄격한 쪽이 이긴다.
 * 토큰에 `write` 스코프가 없으면 프로젝트 설정과 무관하게 항상 `propose_all`.
 */
export function effectivePlanningWritePolicy(
  projectPolicy: PlanningWritePolicy,
  scopes: ReadonlySet<AgentScope>,
): PlanningWritePolicy {
  if (!scopes.has('write')) {
    return PlanningWritePolicy.enum.propose_all;
  }
  return projectPolicy;
}

/** 에이전트가 기획 문서에 더하는 내용이 제안 없이 바로 반영되는 정책인지 */
export function createsGoDirect(policy: PlanningWritePolicy): boolean {
  return (
    policy === PlanningWritePolicy.enum.propose_edits ||
    policy === PlanningWritePolicy.enum.direct_all
  );
}

/** 에이전트가 기획 문서의 기존 내용을 고치거나 지우는 일이 제안 없이 바로 반영되는 정책인지 */
export function editsGoDirect(policy: PlanningWritePolicy): boolean {
  return (
    policy === PlanningWritePolicy.enum.propose_creates ||
    policy === PlanningWritePolicy.enum.direct_all
  );
}
