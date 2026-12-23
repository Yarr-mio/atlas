import { LinkReviewAcknowledge, LinkReviewQuery } from '@polaris/schema';
import { createZodDto } from '@/common/validation/zod-dto.ts';

export class LinkReviewQueryDto extends createZodDto(LinkReviewQuery) {}
/** 이유마다 모양이 달라 클래스로 상속하지 못한다. 검증에 쓸 스키마만 싣는다 */
export class LinkReviewAcknowledgeDto {
  static readonly schema = LinkReviewAcknowledge;
}
