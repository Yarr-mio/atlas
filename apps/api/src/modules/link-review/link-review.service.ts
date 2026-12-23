import { Inject, Injectable } from '@nestjs/common';
import {
  type LinkReview,
  type LinkReviewAcknowledge,
  type LinkReviewList,
  type LinkReviewQuery,
  LinkReviewReason,
} from '@polaris/schema';
import { Database } from '@/infra/prisma/index.ts';
import {
  TARGET_SELECT,
  type TargetRow,
  toTarget,
} from '@/modules/link-target/link-target.service.ts';
import {
  csvReviewPair,
  needsCsvReview,
} from '@/modules/projection/link-status.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

const END_SELECT = { ...TARGET_SELECT, reviewMark: true } as const;

const LINK_SELECT = {
  id: true,
  acknowledgedMark: true,
  source: { select: END_SELECT },
  target: { select: END_SELECT },
} as const;

interface EndRow extends TargetRow {
  reviewMark: string | null;
}

interface LinkRow {
  id: string;
  acknowledgedMark: string | null;
  source: EndRow;
  target: EndRow | null;
}

const pairKey = (item: EndRow, policy: EndRow) =>
  JSON.stringify([item.itemKey, policy.documentId, policy.itemKey]);

/** 이 문서 FR · 화면 쪽 배지만, 같은 두 항목 사이 연결은 하나로 묶는다 */
function reviewsOf(links: readonly LinkRow[], documentId: string) {
  const reviews = new Map<string, LinkReview>();
  for (const link of links) {
    const pair = link.target ? csvReviewPair(link.source, link.target) : null;
    const changed = pair && toTarget(pair.policy);
    if (
      !changed ||
      pair.item.documentId !== documentId ||
      !needsCsvReview(link, link.source, link.target)
    ) {
      continue;
    }
    const key = pairKey(pair.item, pair.policy);
    const found = reviews.get(key);
    reviews.set(key, {
      linkIds: [...(found?.linkIds ?? []), link.id],
      itemKey: pair.item.itemKey,
      reason: LinkReviewReason.enum.csv_overwrite,
      changed,
    });
  }
  return [...reviews.values()];
}

/**
 * "바뀜" 배지(TR-7 ②): 정책 행이 CSV로 덮어써진 뒤 확인하지 않은 FR · 화면 연결. 연결은 어느 문서에서 출발했든
 * (FR → 정책 · 정책 → FR) 같다. 확인값은 투영본 link에 두고, 투영은 이전 확인값을 이어 간다(link-sync)
 */
@Injectable()
export class LinkReviewService {
  private readonly db: Database;
  private readonly access: WorkspaceAccess;
  private readonly projects: ProjectService;

  constructor(
    @Inject(Database) db: Database,
    @Inject(WorkspaceAccess) access: WorkspaceAccess,
    @Inject(ProjectService) projects: ProjectService,
  ) {
    this.db = db;
    this.access = access;
    this.projects = projects;
  }

  private async scope(userId: string, ws: string, key: string) {
    const actor = await this.access.actorFor(ws, userId);
    const project = await this.projects.find(actor, key);
    return { links: this.db.tenant(actor.workspaceId).link, project };
  }

  /** 그 문서 항목들의 "바뀜" 배지 */
  async list(
    userId: string,
    ws: string,
    key: string,
    { documentId }: LinkReviewQuery,
  ): Promise<LinkReviewList> {
    const { links, project } = await this.scope(userId, ws, key);
    const rows = await links.findMany({
      where: {
        targetAnchorId: { not: null },
        source: { document: { projectId: project.id } },
        OR: [{ source: { documentId } }, { target: { documentId } }],
      },
      select: LINK_SELECT,
    });
    return { items: reviewsOf(rows, documentId) };
  }

  /** `확인함`: 연결마다 지금 정책 행의 덮어쓰기 표시를 확인값으로 적는다. 다른 프로젝트 연결은 건드리지 않는다 */
  async acknowledge(
    userId: string,
    ws: string,
    key: string,
    { linkIds }: LinkReviewAcknowledge,
  ): Promise<void> {
    const { links, project } = await this.scope(userId, ws, key);
    const rows = await links.findMany({
      where: {
        id: { in: linkIds },
        source: { document: { projectId: project.id } },
      },
      select: LINK_SELECT,
    });
    for (const link of rows) {
      const pair = link.target ? csvReviewPair(link.source, link.target) : null;
      if (pair) {
        await links.update({
          where: { id: link.id },
          data: { acknowledgedMark: pair.policy.reviewMark },
        });
      }
    }
  }
}
