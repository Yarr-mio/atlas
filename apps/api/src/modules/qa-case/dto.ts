import {
  CreateQaCaseInput,
  ProjectParam,
  QaCaseListQuery,
  QaCaseParam,
  QaCaseSeqParam,
  UpdateQaCaseInput,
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
export class QaTcWorkbookParamDto extends createZodDto(QaTcWorkbookParam) {}
export class QaTcHistoryQueryDto extends createZodDto(QaTcHistoryQuery) {}
