import { CreateVersionTagInput, DocumentVersionParam } from '@polaris/schema';
import { createZodDto } from '@/common/validation/zod-dto.ts';

export class DocumentVersionParamDto extends createZodDto(
  DocumentVersionParam,
) {}
export class CreateVersionTagDto extends createZodDto(CreateVersionTagInput) {}
