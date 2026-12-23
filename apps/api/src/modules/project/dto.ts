import {
  ChangePlanningOwnerInput,
  CreateProjectInput,
  CreateRepositoryInput,
  PlanningApproverParam,
  PlanningDocumentParam,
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
export class PlanningDocumentParamDto extends createZodDto(
  PlanningDocumentParam,
) {}
export class ChangePlanningOwnerDto extends createZodDto(
  ChangePlanningOwnerInput,
) {}
export class RepositoryParamDto extends createZodDto(RepositoryParam) {}
export class CreateRepositoryDto extends createZodDto(CreateRepositoryInput) {}
export class UpdateRepositoryDto extends createZodDto(UpdateRepositoryInput) {}
