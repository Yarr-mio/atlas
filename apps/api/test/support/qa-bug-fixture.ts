import type {
  InboxKind,
  InboxList,
  QaBugActivity,
  QaBugDetail,
} from '@polaris/schema';
import { InboxTargetType } from '@polaris/schema';
import { expect } from 'vitest';
import { startAuthApp } from './auth-app.ts';
import { jsonRequest } from './json-request.ts';
import {
  CREATED,
  OK,
  PROJECT_KEY,
  type QaCaseFixture,
  startQaCaseFixture,
} from './qa-case-fixture.ts';
import { startTestDatabase } from './test-database.ts';

export const FORBIDDEN = 403;
export const CONFLICT = 409;

const BASE = {
  bug: { kind: 'bug', title: '동의 풀림', severity: 'major' },
  improvement: { kind: 'improvement', title: '정렬 옵션' },
  incident: { kind: 'incident', title: '배포 지연', severity: 'critical' },
} as const;

/** 버그 리포트 흐름 테스트, 보고 member, 지정 teammate, 담당 owner */
export class QaBugFixture {
  readonly f: QaCaseFixture;

  constructor(f: QaCaseFixture) {
    this.f = f;
  }

  static async start(): Promise<QaBugFixture> {
    const testDb = await startTestDatabase();
    const auth = await startAuthApp(testDb.databaseUrl);
    return new QaBugFixture(await startQaCaseFixture(testDb, auth));
  }

  async stop(): Promise<void> {
    await this.f.auth.app.close();
    await this.f.testDb.stop();
  }

  url(team = this.f.ws): string {
    return `${this.f.auth.baseUrl}/workspaces/${team}/projects/${PROJECT_KEY}/qa-bugs`;
  }

  post(path: string, cookie: string, body?: unknown): Promise<Response> {
    return jsonRequest(`${this.url()}${path}`, cookie, {
      method: 'POST',
      body,
    });
  }

  async ok(...request: Parameters<QaBugFixture['post']>): Promise<QaBugDetail> {
    const response = await this.post(...request);
    expect(response.status).toBe(CREATED);
    return (await response.json()) as QaBugDetail;
  }

  async rejects(
    status: number,
    ...request: Parameters<QaBugFixture['post']>
  ): Promise<void> {
    expect((await this.post(...request)).status).toBe(status);
  }

  async detail(id: string, cookie = this.f.member.cookie) {
    const response = await jsonRequest(`${this.url()}/${id}`, cookie);
    expect(response.status).toBe(OK);
    return (await response.json()) as QaBugDetail;
  }

  async submit(
    kind: keyof typeof BASE,
    extra: Record<string, unknown> = {},
  ): Promise<QaBugDetail> {
    const created = await this.ok('', this.f.member.cookie, {
      intent: 'submit',
      featureArea: '홈',
      ...BASE[kind],
      ...extra,
    });
    return this.detail(created.id);
  }

  async assigned(...input: Parameters<QaBugFixture['submit']>) {
    const bug = await this.submit(...input);
    return this.ok(`/${bug.id}/assign`, this.f.teammate.cookie, {
      assigneeId: this.f.owner.id,
    });
  }

  async noticeCount(
    cookie: string,
    kind: InboxKind,
    bugId: string,
  ): Promise<number> {
    const response = await jsonRequest(
      `${this.f.auth.baseUrl}/workspaces/${this.f.ws}/inbox?tab=open`,
      cookie,
    );
    expect(response.status).toBe(OK);
    return ((await response.json()) as InboxList).items.filter(
      (item) =>
        item.kind === kind &&
        item.target.type === InboxTargetType.QaBug &&
        item.target.bugReportId === bugId,
    ).length;
  }
}

export function lastActivity(bug: QaBugDetail): QaBugActivity | undefined {
  return bug.activities.at(-1);
}
