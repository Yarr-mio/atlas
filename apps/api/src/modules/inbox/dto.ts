import { InboxItemParam, InboxListQuery } from '@polaris/schema';
import { createZodDto } from '@/common/validation/zod-dto.ts';

export class InboxListQueryDto extends createZodDto(InboxListQuery) {}
export class InboxItemParamDto extends createZodDto(InboxItemParam) {}
