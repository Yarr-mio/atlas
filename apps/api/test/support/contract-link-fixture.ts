import { linkItems } from '@polaris/doc-model';
import type {
  ContractDocList,
  LinkReview,
  LinkReviewList,
} from '@polaris/schema';
import { expect } from 'vitest';
import type { ChangeNoticeFixture } from './change-notice-fixture.ts';
import { callProject } from './dev-doc-fixture.ts';
import type { PlanningDraft } from './dev-link-fixture.ts';
import type { NoticeTeam } from './notice-planning-fixture.ts';
import { NO_CONTENT, OK } from './qa-case-fixture.ts';
import type { SignedInUser } from './signed-in-user.ts';

/** 엔드포인트 · 테이블을 잇고 "바뀜" 배지를 묻고 확인하는 팀원 */
export class ContractLinkFixture {
  private readonly t: ChangeNoticeFixture;

  constructor(t: ChangeNoticeFixture) {
    this.t = t;
  }

  private call(
    path: string,
    init?: Parameters<typeof callProject>[3],
  ): ReturnType<typeof callProject> {
    return callProject(this.t.f, path, this.t.f.member.cookie, init);
  }

  async contracts({ key }: NoticeTeam): Promise<ContractDocList> {
    const res = await this.call(`${key}/link-targets/contracts`);
    expect(res.status).toBe(OK);
    return (await res.json()) as ContractDocList;
  }

  /** 고르기 목록에서 고른 것처럼 그때 해시를 넣어 잇는다 */
  async link(
    team: NoticeTeam,
    from: PlanningDraft,
    source: string,
    itemKey: string,
  ): Promise<void> {
    const { docs } = await this.contracts(team);
    for (const { documentId, items } of docs) {
      const item = items.find((candidate) => candidate.itemKey === itemKey);
      if (item) {
        linkItems(from.doc, {
          source,
          targetDocument: documentId,
          targetItem: itemKey,
          acknowledgedHash: item.contentHash,
        });
      }
    }
  }

  async reviews(
    { key }: NoticeTeam,
    { documentId }: PlanningDraft,
  ): Promise<LinkReview[]> {
    const res = await this.call(`${key}/link-reviews?documentId=${documentId}`);
    expect(res.status).toBe(OK);
    return ((await res.json()) as LinkReviewList).items;
  }

  /** 배지마다 [항목, 바뀐 것의 이름] */
  async badges(team: NoticeTeam, draft: PlanningDraft) {
    return (await this.reviews(team, draft)).map(
      ({ itemKey, reason, changed }) => {
        expect(reason).toBe('contract_changed');
        return [itemKey, changed.label];
      },
    );
  }

  /** 받아 둔 배지의 `확인함`을 누른다 */
  async acknowledgeSeen(
    { key }: NoticeTeam,
    seen: readonly LinkReview[],
  ): Promise<void> {
    for (const { changed: _changed, itemKey: _itemKey, ...body } of seen) {
      const res = await this.call(`${key}/link-reviews/acknowledge`, {
        method: 'POST',
        body,
      });
      expect(res.status).toBe(NO_CONTENT);
    }
  }

  async acknowledge(team: NoticeTeam, draft: PlanningDraft): Promise<void> {
    await this.acknowledgeSeen(team, await this.reviews(team, draft));
  }

  own(devDocId: string, people: readonly SignedInUser[]) {
    return this.t.tenant.devDocAssignee.createMany({
      data: people.map(({ id }) => ({
        workspaceId: this.t.f.workspaceId,
        devDocId,
        userId: id,
      })),
    });
  }
}
