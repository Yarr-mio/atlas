import { MoveToTrashInput, TrashItemParam } from '@polaris/schema';
import { createZodDto } from '@/common/validation/zod-dto.ts';

export class MoveToTrashDto extends createZodDto(MoveToTrashInput) {}
export class TrashItemParamDto extends createZodDto(TrashItemParam) {}
