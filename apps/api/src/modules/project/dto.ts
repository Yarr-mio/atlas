import {
  CreateProjectInput,
  CreateRepositoryInput,
  PlanningApproverParam,
  ProjectParam,
  RepositoryParam,
  UpdateProjectInput,
  UpdateRepositoryInput,
} from '@polaris/schema';
import { createZodDto } from '@/common/validation/zod-dto.ts';

export class ProjectParamDto extends createZodDto(ProjectParam) {}
export class CreateProjectDto extends createZodDto(CreateProjectInput) {}
export class UpdateProjectDto extends createZodDto(UpdateProjectInput) {}
export class PlanningApproverParamDto extends createZodDto(
  PlanningApproverParam,
) {}
export class RepositoryParamDto extends createZodDto(RepositoryParam) {}
export class CreateRepositoryDto extends createZodDto(CreateRepositoryInput) {}
export class UpdateRepositoryDto extends createZodDto(UpdateRepositoryInput) {}
