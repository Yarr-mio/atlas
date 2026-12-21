import {
  AddDevDocExternalLinkInput,
  CreateDevBranchInput,
  CreateDevDocInput,
  DevDocExternalLinkParam,
  DevDocParam,
  ProjectParam,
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
