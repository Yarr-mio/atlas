import { HttpStatus } from '@nestjs/common';
import { ErrorCode } from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import type { TenantClient } from '@/infra/prisma/index.ts';

const ASSIGNEE_NOT_MEMBER = '담당은 같은 팀 멤버만 맡을 수 있습니다.';

/** 담당 후보는 팀원(D-7 · D-15). 아니면 400 */
export async function assertAssignable(
  tenant: Pick<TenantClient, 'workspaceMember'>,
  userId: string,
): Promise<void> {
  const member = await tenant.workspaceMember.findFirst({
    where: { userId },
    select: { userId: true },
  });
  if (!member) {
    throw new AppError(
      ErrorCode.DevDocAssigneeNotMember,
      HttpStatus.BAD_REQUEST,
      ASSIGNEE_NOT_MEMBER,
    );
  }
}
