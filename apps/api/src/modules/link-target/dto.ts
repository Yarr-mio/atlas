import { LinkTargetLookup, LinkTargetQuery } from '@polaris/schema';
import { createZodDto } from '@/common/validation/zod-dto.ts';

export class LinkTargetQueryDto extends createZodDto(LinkTargetQuery) {}
export class LinkTargetLookupDto extends createZodDto(LinkTargetLookup) {}
