import {
  NoticeRecipientsQuery,
  RespondChangeNoticeInput,
} from '@polaris/schema';
import { createZodDto } from '@/common/validation/zod-dto.ts';

export class RespondChangeNoticeDto extends createZodDto(
  RespondChangeNoticeInput,
) {}

/** 일마다 칸이 다른 갈래 스키마라 클래스로 상속하지 못한다. 전역 파이프가 읽을 schema만 단다 */
export class NoticeRecipientsQueryDto {
  static readonly schema = NoticeRecipientsQuery;
}
