import type {
  InboxKind,
  InboxList,
  QaBugActivity,
  QaBugDetail,
} from '@polaris/schema';
import { InboxTargetType } from '@polaris/schema';
import { expect } from 'vitest';
import { lockQaBugReport } from '@/infra/prisma/index.ts';
import { startAuthApp } from './auth-app.ts';
import { jsonRequest } from './json-request.ts';
import { untilLockWaited, untilLockWaiters } from './lock-wait.ts';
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
} as const;

type StoredIncident = Partial<
  Pick<
    QaBugDetail,
    | 'title'
    | 'status'
    | 'symptom'
    | 'impactScope'
    | 'followUp'
    | 'urgentAction'
    | 'qaCaseId'
  >
>;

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

  /** 예전에 만든 장애 종류, 생성 API가 거절해 DB에 직접 저장 */
  async incident(extra: StoredIncident = {}): Promise<QaBugDetail> {
    const tenant = this.f.testDb.db.tenant(this.f.workspaceId);
    const project = await tenant.project.findFirstOrThrow({
      where: { key: PROJECT_KEY },
    });
    const { bugSeq } = await tenant.project.update({
      where: { id: project.id },
      data: { bugSeq: { increment: 1 } },
    });
    const { id } = await tenant.qaBugReport.create({
      data: {
        workspaceId: this.f.workspaceId,
        projectId: project.id,
        seq: bugSeq,
        kind: 'incident',
        title: '배포 지연',
        featureArea: '홈',
        severity: 'critical',
        status: 'awaiting_fix',
        createdBy: this.f.member.id,
        ...extra,
      },
    });
    return this.detail(id);
  }

  async assigned(...input: Parameters<QaBugFixture['submit']>) {
    const bug = await this.submit(...input);
    return this.ok(`/${bug.id}/assign`, this.f.teammate.cookie, {
      assigneeId: this.f.owner.id,
    });
  }

  /** 리포트 행을 잠근 동안 요청을 보내고, 모두 잠금을 기다리면 풀어 실제로 겹치게 함 */
  async whileRowLocked<T = Response>(
    id: string,
    send: () => Promise<T>[],
  ): Promise<T[]> {
    const tenant = this.f.testDb.db.tenant(this.f.workspaceId);
    const { requests } = await tenant.$transaction(async (tx) => {
      await lockQaBugReport(tx, this.f.workspaceId, id);
      const sent = send();
      await untilLockWaiters(this.f.testDb, sent.length);
      return { requests: sent };
    });
    return Promise.all(requests);
  }

  /** 앞 요청이 잠금을 기다린 뒤에 다음 요청을 보내, 겹쳐도 보낸 순서대로 쓰게 함 */
  overlapInOrder<T = Response>(
    id: string,
    first: () => Promise<T>,
    second: () => Promise<T>,
  ): Promise<T[]> {
    return this.whileRowLocked(id, () => [
      first(),
      untilLockWaited(this.f.testDb).then(second),
    ]);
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
