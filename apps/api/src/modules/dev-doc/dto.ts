import {
  CreateCommonDevDocInput,
  CreateDevBranchInput,
  CreateDevDocInput,
  DevDocParam,
  ProjectParam,
  RenameDevDocInput,
} from '@polaris/schema';
import { createZodDto } from '@/common/validation/zod-dto.ts';

export class DevDocProjectParamDto extends createZodDto(ProjectParam) {}
export class DevDocParamDto extends createZodDto(DevDocParam) {}
export class CreateDevBranchDto extends createZodDto(CreateDevBranchInput) {}
export class CreateDevDocDto extends createZodDto(CreateDevDocInput) {}
export class CreateCommonDevDocDto extends createZodDto(
  CreateCommonDevDocInput,
) {}
export class RenameDevDocDto extends createZodDto(RenameDevDocInput) {}
