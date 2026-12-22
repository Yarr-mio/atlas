import {
  CommentBodyInput,
  CommentDocumentParam,
  CommentMessageParam,
  CommentThreadParam,
  CreateCommentThreadInput,
  IssueEntryParam,
  IssueParam,
  MoveCommentBlockInput,
  MoveCommentPinInput,
} from '@polaris/schema';
import { createZodDto } from '@/common/validation/zod-dto.ts';

export class CommentDocumentParamDto extends createZodDto(
  CommentDocumentParam,
) {}
export class CommentThreadParamDto extends createZodDto(CommentThreadParam) {}
export class CommentMessageParamDto extends createZodDto(CommentMessageParam) {}
export class CreateCommentThreadDto extends createZodDto(
  CreateCommentThreadInput,
) {}
export class CommentBodyDto extends createZodDto(CommentBodyInput) {}
export class MoveCommentPinDto extends createZodDto(MoveCommentPinInput) {}
export class MoveCommentBlockDto extends createZodDto(MoveCommentBlockInput) {}
export class IssueCommentParamDto extends createZodDto(IssueParam) {}
export class IssueEntryParamDto extends createZodDto(IssueEntryParam) {}
