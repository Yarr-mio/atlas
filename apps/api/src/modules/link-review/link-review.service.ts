import { Inject, Injectable } from '@nestjs/common';
import {
  type ContractReview,
  type LinkReview,
  type LinkReviewAcknowledge,
  type LinkReviewList,
  type LinkReviewQuery,
  LinkReviewReason,
} from '@polaris/schema';
import { Database } from '@/infra/prisma/index.ts';
import {
  CONTRACT_SELECT,
  type ContractRow,
  toContractTarget,
} from '@/modules/link-target/contract-target-view.ts';
import {
  TARGET_SELECT,
  type TargetRow,
  toTarget,
} from '@/modules/link-target/link-target.service.ts';
import {
  csvReviewPair,
  needsContractReview,
  needsCsvReview,
} from '@/modules/projection/link-status.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

const END_SELECT = {
  ...TARGET_SELECT,
  reviewMark: true,
  contentHash: true,
  document: {
    select: {
      ...TARGET_SELECT.document.select,
      ...CONTRACT_SELECT.document.select,
    },
  },
} as const;

const LINK_SELECT = {
  id: true,
  acknowledgedMark: true,
  acknowledgedHash: true,
  source: { select: END_SELECT },
  target: { select: END_SELECT },
} as const;

interface EndRow extends TargetRow {
  reviewMark: string | null;
  contentHash: string | null;
  document:
    (NonNullable<TargetRow['document']> & ContractRow['document']) | null;
}

interface LinkRow {
  id: string;
  acknowledgedMark: string | null;
  acknowledgedHash: string | null;
  source: EndRow;
  target: EndRow | null;
}

/** 정책 행이 CSV로 덮어써진 연결(TR-7 ②)의 배지. 아니면 null */
function csvReview(link: LinkRow): LinkReview | null {
  const pair = link.target ? csvReviewPair(link.source, link.target) : null;
  const changed = pair && toTarget(pair.policy);
  return changed && needsCsvReview(link, link.source, link.target)
    ? {
        linkIds: [link.id],
        itemKey: pair.item.itemKey,
        reason: LinkReviewReason.enum.csv_overwrite,
        changed,
      }
    : null;
}

/** 이은 엔드포인트 · 테이블의 계약이 바뀐 연결(TR-7 ③ · CD-9)의 배지. 아니면 null */
function contractReview(link: LinkRow): ContractReview | null {
  const changed = link.target && toContractTarget(link.target);
  const contentHash = link.target?.contentHash;
  return changed &&
    contentHash &&
    needsContractReview(link, link.source, link.target)
    ? {
        linkIds: [link.id],
        itemKey: link.source.itemKey,
        reason: LinkReviewReason.enum.contract_changed,
        changed,
        contentHash,
      }
    : null;
}

/** 배지가 뜨는 쪽(FR · 화면)의 문서. 정책 → FR 연결이면 대상 쪽이다 */
function badgeDocument({ source, target }: LinkRow, { itemKey }: LinkReview) {
  return source.itemKey === itemKey ? source.documentId : target?.documentId;
}

const reviewKey = ({ itemKey, changed }: LinkReview) =>
  JSON.stringify([itemKey, changed.documentId, changed.itemKey]);

/** 이 문서 FR · 화면 쪽 배지만, 같은 두 항목 사이 연결은 하나로 묶는다 */
function reviewsOf(links: readonly LinkRow[], documentId: string) {
  const reviews = new Map<string, LinkReview>();
  for (const link of links) {
    const review = csvReview(link) ?? contractReview(link);
    if (!review || badgeDocument(link, review) !== documentId) {
      continue;
    }
    const key = reviewKey(review);
    const found = reviews.get(key);
    reviews.set(key, {
      ...review,
      linkIds: [...(found?.linkIds ?? []), ...review.linkIds],
    });
  }
  return [...reviews.values()];
}

/**
 * `확인함`이 적을 확인값: 정책 행의 덮어쓰기 표시, 또는 화면이 보여 준 엔드포인트 · 테이블의 계약 해시.
 * 그 사이 또 바뀌었으면 지금 해시와 달라 배지가 남고, 팀원이 이미 지금 것을 확인했으면 옛 해시로 되돌리지 않는다
 */
function acknowledgement(link: LinkRow, seen: LinkReviewAcknowledge) {
  if (seen.reason === LinkReviewReason.enum.contract_changed) {
    return contractReview(link) ? { acknowledgedHash: seen.contentHash } : null;
  }
  const pair = link.target && csvReviewPair(link.source, link.target);
  return pair && { acknowledgedMark: pair.policy.reviewMark };
}

/**
 * "바뀜" 배지: 정책 행이 CSV로 덮어써졌거나(TR-7 ②) 이은 엔드포인트 · 테이블의 계약이 바뀐(③ · CD-9) 뒤 확인하지 않은
 * FR · 화면 연결. 정책 연결은 어느 문서에서 출발했든(FR → 정책 · 정책 → FR) 같다. 확인값은 투영본 link에 두고, 투영은 이전 확인값을 이어 간다(link-sync)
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

  /** `확인함`: 연결마다 확인값을 적는다. 다른 프로젝트 연결은 건드리지 않는다 */
  async acknowledge(
    userId: string,
    ws: string,
    key: string,
    seen: LinkReviewAcknowledge,
  ): Promise<void> {
    const { links, project } = await this.scope(userId, ws, key);
    const rows = await links.findMany({
      where: {
        id: { in: seen.linkIds },
        source: { document: { projectId: project.id } },
      },
      select: LINK_SELECT,
    });
    for (const link of rows) {
      const data = acknowledgement(link, seen);
      if (data) {
        await links.update({ where: { id: link.id }, data });
      }
    }
  }
}
