import { Inject, Injectable } from '@nestjs/common';
import type {
  PatchQaBugInput,
  QaBugDetail,
  QaBugParam,
  SupplementQaBugInput,
  TriageQaBugInput,
} from '@polaris/schema';
import { QaBugDetailService } from '@/modules/qa-case/qa-bug-detail.service.ts';
import { patchedBody } from '@/modules/qa-case/qa-bug-patch.ts';
import {
  resubmitBug,
  supplementBug,
} from '@/modules/qa-case/qa-bug-supplement.ts';
import { triageBug } from '@/modules/qa-case/qa-bug-triage.ts';

/** 제목과 본문 수정, 재제출, 심각도와 담당 파트 수정 */
@Injectable()
export class QaBugKindService {
  private readonly detail: QaBugDetailService;

  constructor(@Inject(QaBugDetailService) detail: QaBugDetailService) {
    this.detail = detail;
  }

  supplement(
    userId: string,
    params: QaBugParam,
    input: SupplementQaBugInput,
  ): Promise<QaBugDetail> {
    return this.detail.run(userId, params, (tx, actor) =>
      supplementBug(tx, actor, params.bugId, () => input),
    );
  }

  /** 보낸 칸만 바꾸는 본문 수정 */
  patch(
    userId: string,
    params: QaBugParam,
    input: PatchQaBugInput,
    via: string,
  ): Promise<QaBugDetail> {
    return this.detail.run(
      userId,
      params,
      (tx, actor) =>
        supplementBug(tx, actor, params.bugId, (current) =>
          patchedBody(current, input),
        ),
      via,
    );
  }

  triage(
    userId: string,
    params: QaBugParam,
    input: TriageQaBugInput,
    via: string | null = null,
  ): Promise<QaBugDetail> {
    return this.detail.run(
      userId,
      params,
      async (tx, actor) => ({
        row: await triageBug(tx, actor, params.bugId, input),
        recipients: [],
      }),
      via,
    );
  }

  resubmit(
    userId: string,
    params: QaBugParam,
    via: string | null = null,
  ): Promise<QaBugDetail> {
    return this.detail.run(
      userId,
      params,
      (tx, actor) => resubmitBug(tx, actor, params.bugId),
      via,
    );
  }
}
