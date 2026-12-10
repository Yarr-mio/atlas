import {
  CreateProjectInput,
  ProjectParam,
  UpdateProjectInput,
  WorkspaceParam,
} from '@polaris/schema';
import { createZodDto } from '@/common/validation/zod-dto.ts';

export class WorkspaceParamDto extends createZodDto(WorkspaceParam) {}
export class ProjectParamDto extends createZodDto(ProjectParam) {}
export class CreateProjectDto extends createZodDto(CreateProjectInput) {}
export class UpdateProjectDto extends createZodDto(UpdateProjectInput) {}
