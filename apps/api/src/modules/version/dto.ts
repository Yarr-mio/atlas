import {
  CreateVersionTagInput,
  DocumentVersionParam,
  RestoreVersionInput,
  UpdateVersionNoteInput,
  VersionParam,
} from '@polaris/schema';
import { createZodDto } from '@/common/validation/zod-dto.ts';

export class DocumentVersionParamDto extends createZodDto(
  DocumentVersionParam,
) {}
export class CreateVersionTagDto extends createZodDto(CreateVersionTagInput) {}
export class VersionParamDto extends createZodDto(VersionParam) {}
export class UpdateVersionNoteDto extends createZodDto(
  UpdateVersionNoteInput,
) {}
export class RestoreVersionDto extends createZodDto(RestoreVersionInput) {}
