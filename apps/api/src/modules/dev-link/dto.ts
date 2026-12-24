import {
  DevAssigneeParam,
  DevLinkQuery,
  PlanningLinkInput,
  PlanningSuggestionQuery,
  SetDevAssigneeInput,
} from '@polaris/schema';
import { createZodDto } from '@/common/validation/zod-dto.ts';

export class DevLinkQueryDto extends createZodDto(DevLinkQuery) {}
export class DevAssigneeParamDto extends createZodDto(DevAssigneeParam) {}
export class SetDevAssigneeDto extends createZodDto(SetDevAssigneeInput) {}
export class PlanningLinkDto extends createZodDto(PlanningLinkInput) {}
export class PlanningSuggestionQueryDto extends createZodDto(
  PlanningSuggestionQuery,
) {}
