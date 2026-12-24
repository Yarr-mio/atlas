import {
  DocumentProposalChangeParam,
  DocumentProposalParam,
  PlanningDocumentParam,
} from '@polaris/schema';
import { createZodDto } from '@/common/validation/zod-dto.ts';

export class PlanningDocumentParamDto extends createZodDto(
  PlanningDocumentParam,
) {}

export class DocumentProposalParamDto extends createZodDto(
  DocumentProposalParam,
) {}

export class DocumentProposalChangeParamDto extends createZodDto(
  DocumentProposalChangeParam,
) {}
