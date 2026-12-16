import {
  CreateProjectInput,
  ProjectParam,
  UpdateProjectInput,
} from '@polaris/schema';
import { createZodDto } from '@/common/validation/zod-dto.ts';

export class ProjectParamDto extends createZodDto(ProjectParam) {}
export class CreateProjectDto extends createZodDto(CreateProjectInput) {}
export class UpdateProjectDto extends createZodDto(UpdateProjectInput) {}
