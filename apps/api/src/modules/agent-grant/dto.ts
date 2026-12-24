import {
  AgentGrantParam,
  CreateAgentGrantInput,
  WorkspaceSlugParam,
} from '@polaris/schema';
import { createZodDto } from '@/common/validation/zod-dto.ts';

export class AgentGrantWsParamDto extends createZodDto(WorkspaceSlugParam) {}
export class AgentGrantParamDto extends createZodDto(AgentGrantParam) {}
export class CreateAgentGrantDto extends createZodDto(CreateAgentGrantInput) {}
