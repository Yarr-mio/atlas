import {
  CreateQaBugInput,
  CreateQaCaseInput,
  CreateQaIncidentInput,
  ProjectParam,
  QaBugListQuery,
  QaBugParam,
  QaBugSeqParam,
  QaCaseListQuery,
  QaCaseParam,
  QaCaseSeqParam,
  QaIncidentSeqParam,
  AssignQaBugInput,
  CommentQaBugInput,
  FixQaBugInput,
  FollowUpDocsQaBugInput,
  HoldQaBugInput,
  NeedsReproQaBugInput,
  ReassignQaBugInput,
  RequestQaCompletionInput,
  ReturnQaCompletionInput,
  ReverifyQaBugInput,
  StartFixQaBugInput,
  SupplementQaBugInput,
  UpdateQaBugInput,
  UpdateQaCaseInput,
  UrgentActionQaBugInput,
  QaTcHistoryQuery,
  QaTcWorkbookParam,
} from '@polaris/schema';
import { createZodDto } from '@/common/validation/zod-dto.ts';

export class QaCaseProjectParamDto extends createZodDto(ProjectParam) {}
export class QaCaseParamDto extends createZodDto(QaCaseParam) {}
export class QaCaseSeqParamDto extends createZodDto(QaCaseSeqParam) {}
export class QaCaseListQueryDto extends createZodDto(QaCaseListQuery) {}
export class CreateQaCaseDto extends createZodDto(CreateQaCaseInput) {}
export class UpdateQaCaseDto extends createZodDto(UpdateQaCaseInput) {}
export class RequestQaCompletionDto extends createZodDto(
  RequestQaCompletionInput,
) {}
export class ReturnQaCompletionDto extends createZodDto(
  ReturnQaCompletionInput,
) {}
export class QaTcWorkbookParamDto extends createZodDto(QaTcWorkbookParam) {}
export class QaTcHistoryQueryDto extends createZodDto(QaTcHistoryQuery) {}
export class QaBugProjectParamDto extends createZodDto(ProjectParam) {}
export class QaBugParamDto extends createZodDto(QaBugParam) {}
export class QaBugSeqParamDto extends createZodDto(QaBugSeqParam) {}
export class QaBugListQueryDto extends createZodDto(QaBugListQuery) {}
/** 종류별 쓰기 값, 판별 유니온이라 createZodDto를 쓰지 않음 */
export class CreateQaBugDto {
  static readonly schema = CreateQaBugInput;
}
export class UpdateQaBugDto {
  static readonly schema = UpdateQaBugInput;
}
export class SupplementQaBugDto {
  static readonly schema = SupplementQaBugInput;
}
export class UrgentActionQaBugDto extends createZodDto(
  UrgentActionQaBugInput,
) {}
export class FollowUpDocsQaBugDto extends createZodDto(
  FollowUpDocsQaBugInput,
) {}
export class AssignQaBugDto extends createZodDto(AssignQaBugInput) {}
export class ReassignQaBugDto extends createZodDto(ReassignQaBugInput) {}
export class NeedsReproQaBugDto extends createZodDto(NeedsReproQaBugInput) {}
export class HoldQaBugDto extends createZodDto(HoldQaBugInput) {}
export class StartFixQaBugDto extends createZodDto(StartFixQaBugInput) {}
export class FixQaBugDto extends createZodDto(FixQaBugInput) {}
export class CommentQaBugDto extends createZodDto(CommentQaBugInput) {}
/** 재검증 실패 메모 검사, superRefine이라 createZodDto를 쓰지 않음 */
export class ReverifyQaBugDto {
  static readonly schema = ReverifyQaBugInput;
}
export class QaIncidentProjectParamDto extends createZodDto(ProjectParam) {}
export class QaIncidentSeqParamDto extends createZodDto(QaIncidentSeqParam) {}
export class CreateQaIncidentDto extends createZodDto(CreateQaIncidentInput) {}
export class QaTaskProjectParamDto extends createZodDto(ProjectParam) {}
