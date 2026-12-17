import { LinkReviewAcknowledge, LinkReviewQuery } from '@polaris/schema';
import { createZodDto } from '@/common/validation/zod-dto.ts';

export class LinkReviewQueryDto extends createZodDto(LinkReviewQuery) {}
export class LinkReviewAcknowledgeDto extends createZodDto(
  LinkReviewAcknowledge,
) {}
