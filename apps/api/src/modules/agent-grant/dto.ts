import {
  AgentGrantParam,
  CreateAgentGrantInput,
  WorkspaceSlugParam,
} from '@polaris/schema';
import { z } from 'zod';
import { createZodDto } from '@/common/validation/zod-dto.ts';

export class AgentGrantWsParamDto extends createZodDto(WorkspaceSlugParam) {}
export class AgentGrantParamDto extends createZodDto(AgentGrantParam) {}
export class AgentGrantIdParamDto extends createZodDto(
  z.object({ id: z.uuid() }),
) {}
export class CreateAgentGrantDto extends createZodDto(CreateAgentGrantInput) {}
