import { Inject, Injectable } from '@nestjs/common';
import type {
  QaBugDetail,
  QaBugParam,
  SupplementQaBugInput,
  TriageQaBugInput,
} from '@polaris/schema';
import { QaBugDetailService } from '@/modules/qa-case/qa-bug-detail.service.ts';
import {
  resubmitBug,
  supplementBug,
} from '@/modules/qa-case/qa-bug-supplement.ts';
import { triageBug } from '@/modules/qa-case/qa-bug-triage.ts';

/** 재현 정보 보완과 재제출, 심각도와 담당 파트 수정 */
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
    return this.detail.run(userId, params, async (tx, actor) => ({
      row: await supplementBug(tx, actor, params.bugId, input),
      recipients: [],
    }));
  }

  triage(
    userId: string,
    params: QaBugParam,
    input: TriageQaBugInput,
  ): Promise<QaBugDetail> {
    return this.detail.run(userId, params, async (tx, actor) => ({
      row: await triageBug(tx, actor, params.bugId, input),
      recipients: [],
    }));
  }

  resubmit(userId: string, params: QaBugParam): Promise<QaBugDetail> {
    return this.detail.run(userId, params, (tx, actor) =>
      resubmitBug(tx, actor, params.bugId),
    );
  }
}
