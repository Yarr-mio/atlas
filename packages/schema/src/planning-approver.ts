import { z } from 'zod';
import { ProjectParam } from './project.ts';

/** 기획 문서 승인자 한 명의 경로(CD-31) */
export const PlanningApproverParam = ProjectParam.extend({
  userId: z.uuid(),
});
export type PlanningApproverParam = z.infer<typeof PlanningApproverParam>;

export const PlanningApprover = z.object({
  id: z.uuid(),
  name: z.string(),
});
export type PlanningApprover = z.infer<typeof PlanningApprover>;

/** 프로젝트의 기획 문서 승인자(CD-31). 지정한 순서 */
export const PlanningApproverList = z.object({
  items: z.array(PlanningApprover),
});
export type PlanningApproverList = z.infer<typeof PlanningApproverList>;
