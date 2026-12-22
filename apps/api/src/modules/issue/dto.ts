import {
  CreateIssueInput,
  CreateLabelInput,
  IssueBoardQuery,
  IssueListQuery,
  IssueParam,
  LabelParam,
  MoveIssueInput,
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
