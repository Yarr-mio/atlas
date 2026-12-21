import {
  CreateQaCaseInput,
  ProjectParam,
  QaCaseListQuery,
  QaCaseParam,
  QaCaseSeqParam,
  UpdateQaCaseInput,
  AcquireQaTcLockInput,
  PatchQaTcWorkbookInput,
  QaTcLockTokenInput,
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
export class PatchQaTcWorkbookDto extends createZodDto(
  PatchQaTcWorkbookInput,
) {}
export class AcquireQaTcLockDto extends createZodDto(AcquireQaTcLockInput) {}
export class QaTcLockTokenDto extends createZodDto(QaTcLockTokenInput) {}
