import { HttpStatus, Injectable } from '@nestjs/common';
import { ErrorCode, type TrashKind } from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import type { TrashTarget } from '@/modules/trash/trash-target.ts';

/** 대상 종류 등록부. 대상 모듈이 onModuleInit에서 register한다 */
@Injectable()
export class TrashTargets {
  private readonly targets = new Map<TrashKind, TrashTarget>();

  register(target: TrashTarget): void {
    if (this.targets.has(target.kind)) {
      throw new AppError(
        ErrorCode.ServerInternal,
        HttpStatus.INTERNAL_SERVER_ERROR,
        `휴지통 대상 '${target.kind}'가 이미 등록돼 있다.`,
      );
    }
    this.targets.set(target.kind, target);
  }

  find(kind: TrashKind): TrashTarget | undefined {
    return this.targets.get(kind);
  }
}
