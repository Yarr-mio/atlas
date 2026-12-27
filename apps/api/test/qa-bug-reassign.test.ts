import { setTimeout } from 'node:timers/promises';
import { InboxKind, type QaBugDetail } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CONFLICT,
  FORBIDDEN,
  lastActivity,
  QaBugFixture,
} from './support/qa-bug-fixture.ts';
import { BAD_REQUEST, CREATED } from './support/qa-case-fixture.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const OVERLAP_MS = 500;
const HOLD = { reason: 'not_reproducible', memo: '1.4.1 빌드에서 다시 확인' };
const REPRO = { reason: 'missing_info', memo: '기기 확인' };
const FIX = { cause: '원인', action: '조치' };
const NAMES = { owner: '하늘', member: '민석', teammate: '서연' } as const;

/** 수정 대기에서 각 상태까지 담당자가 거치는 요청 */
const STEPS = {
  awaiting_fix: [],
  needs_repro: [['needs-repro', REPRO]],
  fixing: [['start-fix', {}]],
  awaiting_reverify: [
    ['start-fix', {}],
    ['fix', FIX],
  ],
} as const;

let t: QaBugFixture;

beforeAll(async () => {
  t = await QaBugFixture.start();
  for (const who of ['owner', 'member', 'teammate'] as const) {
    await t.f.testDb.db.global.user.update({
      where: { id: t.f[who].id },
      data: { name: NAMES[who] },
    });
  }
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await t.stop();
});

function changedNotices(cookie: string, bugId: string): Promise<number> {
  return t.noticeCount(cookie, InboxKind.enum.qa_bug_reassigned, bugId);
}

function assignedNotices(cookie: string, bugId: string): Promise<number> {
  return t.noticeCount(cookie, InboxKind.enum.qa_bug_assigned, bugId);
}

/** 리포트 행을 잠근 동안 요청을 보내 모두 같은 값을 읽게 함 */
async function whileRowLocked(
  id: string,
  send: () => Promise<Response>[],
): Promise<Response[]> {
  const tenant = t.f.testDb.db.tenant(t.f.workspaceId);
  const { requests } = await tenant.$transaction(async (tx) => {
    await tx.qaBugReport.update({ where: { id }, data: { urgent: false } });
    const sent = send();
    await setTimeout(OVERLAP_MS);
    return { requests: sent };
  });
  return Promise.all(requests);
}

/** 기록에 남은 이전 담당과 새 담당 */
function moves(bug: QaBugDetail): { from?: string; to?: string }[] {
  return bug.activities.flatMap(({ body }) => {
    const found = /바꿨습니다 · (.+) → (.+)$/.exec(body);
    return found ? [{ from: found[1], to: found[2] }] : [];
  });
}

describe('담당 바꾸기', () => {
  it.each([
    ['awaiting_fix', 'awaiting_fix'],
    ['needs_repro', 'awaiting_fix'],
    ['fixing', 'awaiting_fix'],
    ['awaiting_reverify', 'awaiting_reverify'],
  ] as const)('%s에서 바꾸면 %s가 된다', async (from, to) => {
    const { f } = t;
    const bug = await t.assigned('bug');
    for (const [action, body] of STEPS[from]) {
      await t.ok(`/${bug.id}/${action}`, f.owner.cookie, body);
    }
    const next = await t.ok(`/${bug.id}/reassign`, f.teammate.cookie, {
      assigneeId: f.member.id,
    });
    expect(next.status).toBe(to);
    expect(next.assignee?.userId).toBe(f.member.id);
    expect(next.assignedBy?.userId).toBe(f.teammate.id);
    expect(await assignedNotices(f.member.cookie, bug.id)).toBe(1);
  });

  it.each([
    ['담당자', 'owner'],
    ['지정한 사람도 담당자도 아닌 팀원', 'member'],
  ] as const)(
    '%s도 바꿀 수 있고 바꾼 사람이 기록과 지정한 사람에 남는다',
    async (_, who) => {
      const { f } = t;
      const bug = await t.assigned('bug');
      const next = await t.ok(`/${bug.id}/reassign`, f[who].cookie, {
        assigneeId: f.teammate.id,
      });
      expect(next.assignee?.userId).toBe(f.teammate.id);
      expect(next.assignedBy?.userId).toBe(f[who].id);
      expect(lastActivity(next)).toMatchObject({
        actor: { userId: f[who].id },
        body: '담당 개발자를 바꿨습니다 · 하늘 → 서연',
      });
      expect(await assignedNotices(f.teammate.cookie, bug.id)).toBe(1);
    },
  );

  /** 보고 member, 이전 담당 owner */
  it.each([
    {
      name: '다른 팀원이 바꾸면 보고자와 이전 담당자가 받는다',
      actor: 'teammate',
      to: 'teammate',
      assigned: [],
      changed: ['owner', 'member'],
    },
    {
      name: '보고자가 새 담당이면 보고자는 담당 지정만 받는다',
      actor: 'teammate',
      to: 'member',
      assigned: ['member'],
      changed: ['owner'],
    },
    {
      name: '보고자가 바꾸면 보고자는 받지 않는다',
      actor: 'member',
      to: 'teammate',
      assigned: ['teammate'],
      changed: ['owner'],
    },
    {
      name: '이전 담당자가 바꾸면 이전 담당자는 받지 않는다',
      actor: 'owner',
      to: 'teammate',
      assigned: ['teammate'],
      changed: ['member'],
    },
  ] as const)('알림: $name', async ({ actor, to, assigned, changed }) => {
    const { f } = t;
    const bug = await t.assigned('bug');
    // owner가 처음 담당이 될 때 받은 알림 비우기
    await f.testDb.db
      .tenant(f.workspaceId)
      .inboxItem.deleteMany({ where: { bugReportId: bug.id } });
    await t.ok(`/${bug.id}/reassign`, f[actor].cookie, {
      assigneeId: f[to].id,
    });
    const got = { assigned: [] as string[], changed: [] as string[] };
    for (const who of ['owner', 'member', 'teammate'] as const) {
      if ((await assignedNotices(f[who].cookie, bug.id)) > 0) {
        got.assigned.push(who);
      }
      if ((await changedNotices(f[who].cookie, bug.id)) > 0) {
        got.changed.push(who);
      }
    }
    expect(got).toEqual({ assigned, changed });
  });

  it('담당을 바꿔도 보류는 마지막으로 지정한 사람만 할 수 있다', async () => {
    const { f } = t;
    const bug = await t.assigned('bug');
    await t.ok(`/${bug.id}/reassign`, f.owner.cookie, {
      assigneeId: f.member.id,
    });
    const hold = `/${bug.id}/hold`;
    await t.rejects(FORBIDDEN, hold, f.teammate.cookie, HOLD);
    await t.ok(hold, f.owner.cookie, HOLD);
  });

  it('두 사람이 동시에 바꿔도 기록의 이전 담당과 새 담당이 이어진다', async () => {
    const { f } = t;
    const bug = await t.assigned('bug');
    const path = `/${bug.id}/reassign`;
    const responses = await whileRowLocked(bug.id, () => [
      t.post(path, f.owner.cookie, { assigneeId: f.teammate.id }),
      t.post(path, f.teammate.cookie, { assigneeId: f.member.id }),
    ]);
    const done = responses.filter(({ status }) => status === CREATED);
    const last = await t.detail(bug.id);
    const recorded = moves(last);
    expect(done.length).toBeGreaterThan(0);
    expect(recorded).toHaveLength(done.length);
    expect(recorded.map(({ from }) => from)).toEqual([
      NAMES.owner,
      ...recorded.slice(0, -1).map(({ to }) => to),
    ]);
    expect(recorded.at(-1)?.to).toBe(last.assignee?.name);
  });

  it('같은 사람이나 다른 팀 사람, 바꿀 수 없는 상태면 거절한다', async () => {
    const { f } = t;
    const bug = await t.assigned('bug');
    const path = `/${bug.id}/reassign`;
    const toMember = { assigneeId: f.member.id };
    await t.rejects(CONFLICT, path, f.teammate.cookie, {
      assigneeId: f.owner.id,
    });
    await t.rejects(BAD_REQUEST, path, f.teammate.cookie, {
      assigneeId: f.otherTeamMember.id,
    });
    await t.ok(`/${bug.id}/hold`, f.teammate.cookie, HOLD);
    await t.rejects(CONFLICT, path, f.teammate.cookie, toMember);

    const unassigned = await t.submit('bug');
    await t.rejects(
      CONFLICT,
      `/${unassigned.id}/reassign`,
      f.member.cookie,
      toMember,
    );
  });
});
