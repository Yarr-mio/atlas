import { Inject, Injectable } from '@nestjs/common';
import { Database } from '@/infra/prisma/index.ts';
import { type Change, RealtimeBus } from '@/infra/realtime/index.ts';
import { OpenPullRequestReader } from '@/modules/github/open-pull-request-reader.service.ts';
import { claimDelivery } from '@/modules/github/webhook-delivery.ts';
import type { WebhookTx } from '@/modules/github/webhook-effects.ts';

/** 한 팀에 반영하는 일 */
export type WebhookEffect = (
  tx: WebhookTx,
  workspaceId: string,
) => Promise<Change[]>;

/** 배달이 할 일 */
export interface WebhookPlan {
  installationId: bigint;
  effect: WebhookEffect;
  /** 이어진 PR이 모두 머지됐는지 판정한다. 아직 읽지 못한 열린 PR이 있으면 먼저 읽는다 */
  needsOpenPullRequests?: boolean;
}

/** 배달을 그 설치로 이은 팀마다 한 트랜잭션으로 반영하고 화면에 알린다 */
@Injectable()
export class WebhookApplier {
  private readonly db: Database;
  private readonly events: RealtimeBus;
  private readonly openPullRequests: OpenPullRequestReader;

  constructor(
    @Inject(Database) db: Database,
    @Inject(RealtimeBus) events: RealtimeBus,
    @Inject(OpenPullRequestReader) openPullRequests: OpenPullRequestReader,
  ) {
    this.db = db;
    this.events = events;
    this.openPullRequests = openPullRequests;
  }

  async apply(
    { installationId, effect, needsOpenPullRequests }: WebhookPlan,
    deliveryId: string,
  ): Promise<void> {
    const workspaceIds =
      await this.db.workspacesWithGitHubInstallation(installationId);
    for (const workspaceId of workspaceIds) {
      if (needsOpenPullRequests) {
        await this.openPullRequests.fill(workspaceId);
      }
      const changes = await this.db
        .tenant(workspaceId)
        .$transaction(async (tx) =>
          (await claimDelivery(tx, workspaceId, deliveryId))
            ? effect(tx, workspaceId)
            : [],
        );
      this.events.publish(workspaceId, ...changes);
    }
  }
}
