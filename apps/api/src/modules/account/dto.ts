import { IdParam, UpdateMeInput } from '@polaris/schema';
import { createZodDto } from '@/common/validation/zod-dto.ts';

export class IdParamDto extends createZodDto(IdParam) {}
export class UpdateMeDto extends createZodDto(UpdateMeInput) {}
