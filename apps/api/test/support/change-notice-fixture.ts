import {
  type ChangeNoticeEvent,
  type InboxItem,
  type InboxList,
  type InboxTarget,
  InboxTargetType,
  type NoticeRecipients,
  type VersionItem,
  type VersionList,
  type VersionNotice,
  type VersionNoticeList,
} from '@polaris/schema';
import { expect } from 'vitest';
import { InboxMailDelivery } from '@/modules/inbox-mail/inbox-mail-delivery.service.ts';
import { startAuthApp } from './auth-app.ts';
import { callProject } from './dev-doc-fixture.ts';
import { jsonRequest } from './json-request.ts';
import { NoticePlanning, type NoticeTeam } from './notice-planning-fixture.ts';
import { CREATED, OK, startQaCaseFixture } from './qa-case-fixture.ts';
import type { SignedInUser } from './signed-in-user.ts';
import { startTestDatabase } from './test-database.ts';

export const NOTES = {
  changeSummary: 'FR-01 중복 저장 막기',
  changeReason: '문의가 많음',
};
export const LABELS = { first: '1.0.0', next: '1.1.0' };

type PlanChange = Extract<
  InboxTarget,
  { type: typeof InboxTargetType.PlanChange }
>;

export interface TagRequest {
  documentId?: string;
  by?: SignedInUser;
  label: string;
  notes?: Partial<typeof NOTES>;
}

/** 기획 변경 알림 통합 테스트: 태그 · 복원 · 받은함 · 응답 API를 부른다 */
export class ChangeNoticeFixture extends NoticePlanning {
  static async start(): Promise<ChangeNoticeFixture> {
    const testDb = await startTestDatabase();
    const auth = await startAuthApp(testDb.databaseUrl);
    return new ChangeNoticeFixture(await startQaCaseFixture(testDb, auth));
  }

  async stop(): Promise<void> {
    await this.f.auth.app.close();
    await this.f.testDb.stop();
  }

  private document(
    { key, prd }: NoticeTeam,
    path: string,
    by: SignedInUser,
    init: { documentId?: string; body?: unknown; team?: string } = {},
  ): Promise<Response> {
    const { documentId = prd.documentId, body, team } = init;
    return callProject(
      this.f,
      `${key}/documents/${documentId}/${path}`,
      by.cookie,
      {
        method: body === undefined ? 'GET' : 'POST',
        body,
        ...(team === undefined ? {} : { team }),
      },
    );
  }

  callTag(
    team: NoticeTeam,
    { documentId, by = team.a, label, notes = NOTES }: TagRequest,
  ): Promise<Response> {
    return this.document(team, 'versions', by, {
      ...(documentId === undefined ? {} : { documentId }),
      body: { label, ...notes },
    });
  }

  async tag(team: NoticeTeam, request: TagRequest): Promise<void> {
    expect((await this.callTag(team, request)).status).toBe(CREATED);
  }

  async versions(
    team: NoticeTeam,
    documentId?: string,
  ): Promise<VersionItem[]> {
    const res = await this.document(
      team,
      'versions',
      team.a,
      documentId === undefined ? {} : { documentId },
    );
    expect(res.status).toBe(OK);
    return ((await res.json()) as VersionList).items;
  }

  async versionId(team: NoticeTeam, label: string): Promise<string> {
    const found = (await this.versions(team)).find((v) => v.label === label);
    if (!found) {
      throw new Error(`버전 ${label}이 없다`);
    }
    return found.id;
  }

  restore(
    team: NoticeTeam,
    versionId: string,
    { by = team.a, reason }: { by?: SignedInUser; reason?: string } = {},
  ): Promise<Response> {
    return this.document(team, `versions/${versionId}/restore`, by, {
      body: reason === undefined ? {} : { reason },
    });
  }

  /** 승인자 C가 승인하거나 취소한다 */
  approval(
    team: NoticeTeam,
    versionId: string,
    action: 'approve' | 'revoke-approval',
    body: unknown,
  ): Promise<Response> {
    return this.document(team, `versions/${versionId}/${action}`, team.c, {
      body,
    });
  }

  callRecipients(
    team: NoticeTeam,
    query: string,
    by = team.a,
    init: { documentId?: string; team?: string } = {},
  ): Promise<Response> {
    return this.document(team, `notice-recipients?${query}`, by, init);
  }

  /** 미리 보기의 받는 사람 id */
  async recipients(
    team: NoticeTeam,
    event: ChangeNoticeEvent,
    init: { versionId?: string; documentId?: string; by?: SignedInUser } = {},
  ): Promise<string[]> {
    const { versionId, documentId, by } = init;
    const query =
      versionId === undefined
        ? `event=${event}`
        : `event=${event}&versionId=${versionId}`;
    const res = await this.callRecipients(
      team,
      query,
      by,
      documentId === undefined ? {} : { documentId },
    );
    expect(res.status).toBe(OK);
    return ((await res.json()) as NoticeRecipients).people
      .map(({ id }) => id)
      .sort();
  }

  callNotices(
    team: NoticeTeam,
    versionId: string,
    by = team.a,
    ws?: string,
  ): Promise<Response> {
    return this.document(
      team,
      `versions/${versionId}/notices`,
      by,
      ws === undefined ? {} : { team: ws },
    );
  }

  async notices(team: NoticeTeam, versionId: string): Promise<VersionNotice[]> {
    const res = await this.callNotices(team, versionId);
    expect(res.status).toBe(OK);
    return ((await res.json()) as VersionNoticeList).items;
  }

  private callInbox(
    by: SignedInUser,
    path: string,
    body?: unknown,
    ws = this.f.ws,
  ) {
    return jsonRequest(
      `${this.f.auth.baseUrl}/workspaces/${ws}/inbox${path}`,
      by.cookie,
      { method: body === undefined ? 'GET' : 'POST', body },
    );
  }

  async inbox(
    by: SignedInUser,
    tab: 'open' | 'resolved' = 'open',
  ): Promise<InboxItem[]> {
    const res = await this.callInbox(by, `?tab=${tab}`);
    expect(res.status).toBe(OK);
    return ((await res.json()) as InboxList).items;
  }

  /** 그 프로젝트에서 받은 미해결 기획 변경 · 일정 영향. A의 받은함은 테스트끼리 함께 쓴다 */
  async planChanges(
    team: NoticeTeam,
    by: SignedInUser,
    tab: 'open' | 'resolved' = 'open',
  ): Promise<(InboxItem & { target: PlanChange })[]> {
    return (await this.inbox(by, tab)).filter(
      (item): item is InboxItem & { target: PlanChange } =>
        item.target.type === InboxTargetType.PlanChange &&
        item.target.projectKey === team.key,
    );
  }

  /** 받은 알림이 딱 하나여야 한다 */
  async onlyPlanChange(team: NoticeTeam, by: SignedInUser) {
    const items = await this.planChanges(team, by);
    expect(items).toHaveLength(1);
    return items[0] as InboxItem & { target: PlanChange };
  }

  respond(
    by: SignedInUser,
    itemId: string,
    body: unknown,
    ws?: string,
  ): Promise<Response> {
    return this.callInbox(by, `/${itemId}/response`, body, ws);
  }

  resolve(by: SignedInUser, itemId: string): Promise<Response> {
    return this.callInbox(by, `/${itemId}/resolve`, {});
  }

  /** 밀린 받은함 메일을 보내고 그 사람이 받은 메일을 돌려준다 */
  async mailsTo({ id }: SignedInUser) {
    await this.f.auth.app.get(InboxMailDelivery).deliverDue(new Date());
    const { email } = await this.f.testDb.db.global.user.findUniqueOrThrow({
      where: { id },
    });
    return this.f.auth.mailer.sent.filter(({ to }) => to === email);
  }

  /** 이 프로젝트에서 만들어진 알림 행 수 */
  noticeCount({ key }: NoticeTeam): Promise<number> {
    return this.tenant.changeNotice.count({
      where: { version: { document: { project: { key } } } },
    });
  }

  /** run이 도는 동안 받은함에 행을 넣으면 실패한다 */
  whileInboxFails<T>(run: () => Promise<T>): Promise<T> {
    return this.whileWritesFail('inbox_item', run);
  }

  /** run이 도는 동안 문서 내용을 저장하면 실패한다 */
  whileSaveFails<T>(run: () => Promise<T>): Promise<T> {
    return this.whileWritesFail('document_content', run);
  }

  private async whileWritesFail<T>(
    table: 'inbox_item' | 'document_content',
    run: () => Promise<T>,
  ): Promise<T> {
    await this.ddl(`
      CREATE FUNCTION reject_write() RETURNS trigger LANGUAGE plpgsql AS
      $$ BEGIN RAISE EXCEPTION 'write rejected'; END $$`);
    await this.ddl(`
      CREATE TRIGGER reject_write BEFORE INSERT OR UPDATE ON ${table}
      FOR EACH ROW EXECUTE FUNCTION reject_write()`);
    try {
      return await run();
    } finally {
      await this.ddl(`DROP TRIGGER reject_write ON ${table}`);
      await this.ddl('DROP FUNCTION reject_write()');
    }
  }

  private async ddl(statement: string): Promise<void> {
    // eslint-disable-next-line no-restricted-syntax -- 테스트 DB에 실패를 심는 트리거 DDL이라 테넌트 데이터를 거치지 않는다
    await this.f.testDb.prisma.$executeRawUnsafe(statement);
  }
}
