import { HttpStatus } from '@nestjs/common';
import { ErrorCode, QaTcActorKind } from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';

export type QaTcRequestActor = {
  userId: string;
  actorKind: QaTcActorKind;
  viaGrantId: string | null;
};

type StoredRequestActor = {
  resultVersion: number;
  userId: string | null;
  actorKind: string;
  viaGrantId: string | null;
};

/** 같은 requestId 기록과 요청 주체 비교, 다르면 409 */
export function replayedVersion(
  applied: StoredRequestActor,
  actor: QaTcRequestActor,
): number {
  const sameKind = applied.actorKind === actor.actorKind;
  const sameUser = applied.userId === null || applied.userId === actor.userId;
  const sameGrant =
    actor.actorKind === QaTcActorKind.user ||
    applied.viaGrantId === actor.viaGrantId;
  if (!sameKind || !sameUser || !sameGrant) {
    throw new AppError(
      ErrorCode.QaTcRequestConflict,
      HttpStatus.CONFLICT,
      '같은 requestId를 다른 주체가 사용했습니다.',
    );
  }
  return applied.resultVersion;
}
