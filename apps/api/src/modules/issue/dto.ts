import {
  AddIssueLinkInput,
  CreateIssueInput,
  DevDocIssuesParam,
  CreateLabelInput,
  IssueBoardQuery,
  IssueLinkParam,
  IssueListQuery,
  IssueParam,
  LabelParam,
  MoveIssueInput,
  PostStatusUpdateInput,
  ProjectParam,
  UpdateIssueInput,
  UpdateLabelInput,
} from '@polaris/schema';
import { createZodDto } from '@/common/validation/zod-dto.ts';

export class IssueProjectParamDto extends createZodDto(ProjectParam) {}
export class IssueParamDto extends createZodDto(IssueParam) {}
export class IssueListQueryDto extends createZodDto(IssueListQuery) {}
export class IssueBoardQueryDto extends createZodDto(IssueBoardQuery) {}
export class CreateIssueDto extends createZodDto(CreateIssueInput) {}
export class UpdateIssueDto extends createZodDto(UpdateIssueInput) {}
export class MoveIssueDto extends createZodDto(MoveIssueInput) {}
export class LabelParamDto extends createZodDto(LabelParam) {}
export class CreateLabelDto extends createZodDto(CreateLabelInput) {}
export class UpdateLabelDto extends createZodDto(UpdateLabelInput) {}
export class PostStatusUpdateDto extends createZodDto(PostStatusUpdateInput) {}
export class AddIssueLinkDto extends createZodDto(AddIssueLinkInput) {}
export class IssueLinkParamDto extends createZodDto(IssueLinkParam) {}
export class DevDocIssuesParamDto extends createZodDto(DevDocIssuesParam) {}
