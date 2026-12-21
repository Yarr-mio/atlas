import {
  CreateProjectInput,
  PlanningApproverParam,
  ProjectParam,
  UpdateProjectInput,
} from '@polaris/schema';
import { createZodDto } from '@/common/validation/zod-dto.ts';

export class ProjectParamDto extends createZodDto(ProjectParam) {}
export class CreateProjectDto extends createZodDto(CreateProjectInput) {}
export class UpdateProjectDto extends createZodDto(UpdateProjectInput) {}
export class PlanningApproverParamDto extends createZodDto(
  PlanningApproverParam,
) {}
