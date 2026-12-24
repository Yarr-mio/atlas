import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import {
  type IssueStatusUpdateEntry,
  IssueTimelineEntryType,
} from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';
import {
  type IssueTimelineSource,
  IssueTimelineSources,
} from '@/modules/issue/issue-timeline.ts';
import { readLinkTitles } from '@/modules/issue/status-update-links.ts';
import {
  STATUS_UPDATE_SELECT,
  toStatusUpdateItem,
} from '@/modules/issue/status-update-view.ts';

/** 타임라인의 진행 기록 원천(저장 status_update, 추가 전용) */
@Injectable()
export class IssueProgressTimeline
  implements IssueTimelineSource, OnModuleInit
{
  readonly kind = IssueTimelineEntryType.StatusUpdate;
  private readonly sources: IssueTimelineSources;

  constructor(@Inject(IssueTimelineSources) sources: IssueTimelineSources) {
    this.sources = sources;
  }

  onModuleInit(): void {
    this.sources.register(this);
  }

  async list(
    tenant: TenantClient,
    issueId: string,
  ): Promise<IssueStatusUpdateEntry[]> {
    const rows = await tenant.statusUpdate.findMany({
      where: { issueId },
      select: STATUS_UPDATE_SELECT,
    });
    const titles = await readLinkTitles(tenant, rows);
    return rows.map((row) => ({
      type: IssueTimelineEntryType.StatusUpdate,
      ...toStatusUpdateItem(row, titles),
    }));
  }
}
