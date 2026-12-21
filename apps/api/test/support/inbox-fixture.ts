import type { InboxCount, InboxList, VersionList } from '@polaris/schema';
import { expect } from 'vitest';
import { tagsVersions } from '@/modules/version/version-judge.ts';
import { jsonRequest } from './json-request.ts';
import { SseReader } from './sse-reader.ts';
import { VersionFixture, type VersionTeam } from './version-fixture.ts';

export const APPROVER_NAME = '하늘';
export const LABEL = '1.0.0';
const OWNER_NAME = '지은';
const REASON = 'FR-03 범위 재검토';
const OK = 200;

/** 받은함 통합 테스트: 버전을 태그한 팀 · 승인 · 받은함 API · SSE */
export class InboxFixture {
  readonly fx: VersionFixture;
  private readonly streams: SseReader[] = [];

  private constructor(fx: VersionFixture) {
    this.fx = fx;
  }

  static async start(): Promise<InboxFixture> {
    return new InboxFixture(await VersionFixture.start(tagsVersions));
  }

  async stop(): Promise<void> {
    await Promise.all(this.streams.map((stream) => stream.cancel()));
    await this.fx.stop();
  }

  inbox(caller: VersionTeam, path = '', method?: string) {
    return jsonRequest(
      `${this.fx.auth.baseUrl}/workspaces/${caller.ws}/inbox${path}`,
      caller.cookie,
      { method },
    );
  }

  async list(
    caller: VersionTeam,
    tab: 'open' | 'resolved' = 'open',
  ): Promise<InboxList> {
    const res = await this.inbox(caller, `?tab=${tab}`);
    expect(res.status).toBe(OK);
    return (await res.json()) as InboxList;
  }

  async openCount(caller: VersionTeam): Promise<number> {
    const res = await this.inbox(caller, '/count');
    expect(res.status).toBe(OK);
    return ((await res.json()) as InboxCount).open;
  }

  resolve(caller: VersionTeam, itemId: string) {
    return this.inbox(caller, `/${itemId}/resolve`, 'POST');
  }

  async connect(caller: VersionTeam): Promise<SseReader> {
    const res = await jsonRequest(
      `${this.fx.auth.baseUrl}/workspaces/${caller.ws}/events`,
      caller.cookie,
    );
    expect(res.status).toBe(OK);
    const stream = new SseReader(res);
    this.streams.push(stream);
    return stream;
  }

  tenant(team: VersionTeam) {
    return this.fx.testDb.db.tenant(team.target.workspaceId);
  }

  rowsOf(team: VersionTeam) {
    return this.tenant(team).inboxItem.findMany({
      orderBy: { createdAt: 'asc' },
    });
  }

  /** writer(민석)가 v1.0.0을 태그, 승인자 하늘, 승인자가 아닌 owner 지은 */
  async approvalTeam() {
    const writer = await this.fx.team();
    const approver = await this.fx.member(writer, APPROVER_NAME);
    const owner = await this.fx.member(writer, OWNER_NAME, 'owner');
    await this.fx.addApprover(writer, approver);
    await this.fx.save(writer);
    await this.fx.tag(writer, { label: LABEL });
    const res = await this.fx.call(writer, 'versions');
    const [version] = ((await res.json()) as VersionList).items;
    if (!version) {
      throw new Error('버전이 없습니다');
    }
    return { writer, approver, owner, versionId: version.id };
  }

  approve(caller: VersionTeam, versionId: string) {
    return this.fx.call(caller, `versions/${versionId}/approve`, {
      method: 'POST',
    });
  }

  revoke(caller: VersionTeam, versionId: string) {
    return this.fx.call(caller, `versions/${versionId}/revoke-approval`, {
      body: { reason: REASON },
    });
  }
}
