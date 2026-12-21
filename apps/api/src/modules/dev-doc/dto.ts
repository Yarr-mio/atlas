import {
  CreateCommonDevDocInput,
  CreateDevBranchInput,
  CreateDevDocInput,
  DevBranchAssigneeParam,
  DevBranchParam,
  DevDocAssigneeParam,
  DevDocExportQuery,
  DevDocFilter,
  DevDocParam,
  ProjectParam,
  RenameDevDocInput,
  UpdateDevBranchInput,
  UpdateDevDocPropertiesInput,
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
export class DevDocAssigneeParamDto extends createZodDto(DevDocAssigneeParam) {}
export class DevBranchParamDto extends createZodDto(DevBranchParam) {}
export class DevBranchAssigneeParamDto extends createZodDto(
  DevBranchAssigneeParam,
) {}
export class UpdateDevBranchDto extends createZodDto(UpdateDevBranchInput) {}
export class UpdateDevDocPropertiesDto extends createZodDto(
  UpdateDevDocPropertiesInput,
) {}
export class DevDocFilterDto extends createZodDto(DevDocFilter) {}
export class DevDocExportQueryDto extends createZodDto(DevDocExportQuery) {}
