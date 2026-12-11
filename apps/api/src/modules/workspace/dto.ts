import {
  AuditLogQuery,
  CreateEmailInvitesInput,
  CreateInviteLinkInput,
  CreateWorkspaceInput,
  HoldInviteInput,
  InviteParam,
  MemberParam,
  UpdateAgentGuideInput,
  UpdateMemberInput,
  UpdateWorkspaceInput,
  WorkspaceSlugParam,
} from '@polaris/schema';
import { createZodDto } from '@/common/validation/zod-dto.ts';

export class WorkspaceSlugParamDto extends createZodDto(WorkspaceSlugParam) {}
export class CreateWorkspaceDto extends createZodDto(CreateWorkspaceInput) {}
export class UpdateWorkspaceDto extends createZodDto(UpdateWorkspaceInput) {}
export class MemberParamDto extends createZodDto(MemberParam) {}
export class UpdateMemberDto extends createZodDto(UpdateMemberInput) {}
export class InviteParamDto extends createZodDto(InviteParam) {}
export class CreateEmailInvitesDto extends createZodDto(
  CreateEmailInvitesInput,
) {}
export class CreateInviteLinkDto extends createZodDto(CreateInviteLinkInput) {}
export class HoldInviteDto extends createZodDto(HoldInviteInput) {}
export class UpdateAgentGuideDto extends createZodDto(UpdateAgentGuideInput) {}
export class AuditLogQueryDto extends createZodDto(AuditLogQuery) {}
