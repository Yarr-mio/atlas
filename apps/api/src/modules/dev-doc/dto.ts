import {
  AddDevDocExternalLinkInput,
  CreateCommonDevDocInput,
  CreateDevBranchInput,
  CreateDevDocInput,
  DevDocExternalLinkParam,
  DevBranchAssigneeParam,
  DevBranchParam,
  DevDocAssigneeParam,
  DevDocExportQuery,
  DevDocHistoryChangeParam,
  DevDocParam,
  ProjectParam,
  RenameDevDocInput,
  UpdateDevBranchInput,
  UpdateDevDocFilterInput,
  UpdateDevDocPropertiesInput,
} from '@polaris/schema';
import { createZodDto } from '@/common/validation/zod-dto.ts';

export class DevDocProjectParamDto extends createZodDto(ProjectParam) {}
export class DevDocParamDto extends createZodDto(DevDocParam) {}
export class CreateDevBranchDto extends createZodDto(CreateDevBranchInput) {}
export class CreateDevDocDto extends createZodDto(CreateDevDocInput) {}
export class DevDocExternalLinkParamDto extends createZodDto(
  DevDocExternalLinkParam,
) {}
export class AddDevDocExternalLinkDto extends createZodDto(
  AddDevDocExternalLinkInput,
) {}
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
export class UpdateDevDocFilterDto extends createZodDto(
  UpdateDevDocFilterInput,
) {}
export class DevDocExportQueryDto extends createZodDto(DevDocExportQuery) {}
export class DevDocHistoryChangeParamDto extends createZodDto(
  DevDocHistoryChangeParam,
) {}
