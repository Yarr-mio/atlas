import {
  addPolicyRow,
  addPolicyTable,
  linkItems,
  setPrdCell,
  updateItem,
} from '@polaris/doc-model';
import { expect } from 'vitest';
import { createBranch, createDevDoc } from './dev-doc-fixture.ts';
import {
  callAssign,
  type PlanningDraft,
  planningDraft,
  projectWithFr,
} from './dev-link-fixture.ts';
import { NO_CONTENT, type QaCaseFixture } from './qa-case-fixture.ts';
import {
  addMember,
  type SignedInUser,
  signedInUser,
} from './signed-in-user.ts';

/** 기획 담당 A(프로젝트를 만든 사람)와 개발자 B · C · D. FR 하나가 든 PRD */
export interface NoticeTeam {
  key: string;
  prd: PlanningDraft;
  fr: string;
  a: SignedInUser;
  b: SignedInUser;
  c: SignedInUser;
  d: SignedInUser;
}

/** 기획 변경 알림 테스트의 준비: 사람 · 기획 문서 · 담당 · 개발 문서 연결 */
export class NoticePlanning {
  readonly f: QaCaseFixture;

  protected constructor(f: QaCaseFixture) {
    this.f = f;
  }

  get tenant() {
    return this.f.testDb.db.tenant(this.f.workspaceId);
  }

  async person(): Promise<SignedInUser> {
    const user = await signedInUser(this.f.testDb, this.f.auth);
    await addMember(this.f.testDb, this.f.workspaceId, user.id);
    return user;
  }

  /** 사람을 테스트마다 새로 만들어 받은함이 섞이지 않는다. 프로젝트는 늘 owner(A)가 만든다 */
  async team(prefix: string): Promise<NoticeTeam> {
    const { key, prd, itemKey } = await projectWithFr(this.f, prefix);
    const [b, c, d] = [
      await this.person(),
      await this.person(),
      await this.person(),
    ];
    return { key, prd, fr: itemKey, a: this.f.owner, b, c, d };
  }

  async assign(
    { key, prd }: NoticeTeam,
    itemKey: string,
    user: SignedInUser,
    documentId = prd.documentId,
  ): Promise<void> {
    const res = await callAssign(this.f, key, {
      documentId,
      itemKey,
      userId: user.id,
    });
    expect(res.status).toBe(NO_CONTENT);
  }

  /** 새 브랜치 폴더의 개발 문서. 폴더 담당은 assignees뿐이다(만든 사람은 뺀다) */
  async folderDoc(
    { key }: NoticeTeam,
    assignees: readonly SignedInUser[],
  ): Promise<string> {
    const branch = await createBranch(this.f, key, {
      name: 'feat/save',
      repositoryId: null,
    });
    await this.tenant.devBranchAssignee.deleteMany({
      where: { branchId: branch.id },
    });
    await this.tenant.devBranchAssignee.createMany({
      data: assignees.map(({ id }) => ({
        workspaceId: this.f.workspaceId,
        branchId: branch.id,
        userId: id,
      })),
    });
    const doc = await createDevDoc(this.f, key, {
      branchId: branch.id,
      category: 'design',
      title: '저장 설계',
    });
    return doc.id;
  }

  /** 정책 행 하나가 든 정책 문서 */
  async policy({ key }: NoticeTeam) {
    const draft = await planningDraft(this.f, key, 'policy');
    const { tableId } = addPolicyTable(draft.doc, {
      title: '저장 정책',
      at: { x: 0, y: 0 },
    });
    const row = addPolicyRow(draft.doc, tableId);
    if (row === null) {
      throw new Error('정책 행을 만들지 못했다');
    }
    await draft.save();
    return { draft, row };
  }

  async editPolicy(draft: PlanningDraft, row: string, value: string) {
    updateItem(draft.doc, row, { 'cell:limit': value });
    await draft.save();
  }

  async editFr(prd: PlanningDraft, fr: string, detail: string): Promise<void> {
    setPrdCell(prd.doc, { rowId: fr, column: 'detail' }, detail);
    await prd.save();
  }

  link(from: PlanningDraft, source: string, to: PlanningDraft, item: string) {
    linkItems(from.doc, {
      source,
      targetDocument: to.documentId,
      targetItem: item,
    });
  }
}
