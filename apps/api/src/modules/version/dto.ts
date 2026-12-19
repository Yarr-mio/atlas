import {
  CreateVersionTagInput,
  DocumentVersionParam,
  RevokeVersionApprovalInput,
  UpdateVersionNoteInput,
  VersionCompareQuery,
  VersionParam,
} from '@polaris/schema';
import { createZodDto } from '@/common/validation/zod-dto.ts';

export class DocumentVersionParamDto extends createZodDto(
  DocumentVersionParam,
) {}
export class CreateVersionTagDto extends createZodDto(CreateVersionTagInput) {}
export class VersionParamDto extends createZodDto(VersionParam) {}
export class RevokeVersionApprovalDto extends createZodDto(
  RevokeVersionApprovalInput,
) {}
export class UpdateVersionNoteDto extends createZodDto(
  UpdateVersionNoteInput,
) {}
export class VersionCompareQueryDto extends createZodDto(VersionCompareQuery) {}
