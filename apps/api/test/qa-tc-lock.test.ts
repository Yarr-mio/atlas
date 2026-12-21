import { randomUUID } from 'node:crypto';
import type { QaTcLockGrant } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { callQa, OK } from './support/qa-case-fixture.ts';
import {
  acquire,
  cellOp,
  CONFLICT,
  createWorkbook,
  grant,
  newCase,
  NO_CONTENT,
  patch,
  readWorkbook,
  useQaTcContext,
  workbookPath,
} from './support/qa-tc-fixture.ts';

const CONCURRENT = 6;
const EXPIRED_AGO_MS = 1000;
const c = useQaTcContext();

describe('편집 잠금', () => {
  it('동시에 잠금을 요청하면 한 명만 성공한다', async () => {
    const id = await newCase(c);
    await createWorkbook(c, id);
    const cookies = [
      c.f.member.cookie,
      c.f.teammate.cookie,
      c.f.owner.cookie,
      c.f.member.cookie,
      c.f.teammate.cookie,
      c.f.owner.cookie,
    ];
    const responses = await Promise.all(
      cookies.slice(0, CONCURRENT).map((cookie) => acquire(c, id, cookie)),
    );
    const statuses = responses.map((response) => response.status);
    expect(statuses.filter((status) => status === OK)).toHaveLength(1);
    expect(statuses.filter((status) => status === CONFLICT)).toHaveLength(
      CONCURRENT - 1,
    );
  });

  it('만료된 잠금은 다른 사용자가 얻을 수 있다', async () => {
    const id = await newCase(c);
    await createWorkbook(c, id);
    await grant(c, id, c.f.member.cookie);
    const blocked = await acquire(c, id, c.f.teammate.cookie);
    expect(blocked.status).toBe(CONFLICT);
    expect(await blocked.json()).toMatchObject({
      code: 'qa.tc_lock_conflict',
    });

    await c.testDb.db.tenant(c.f.workspaceId).qaTcLock.update({
      where: {
        workspaceId_qaCaseId: {
          workspaceId: c.f.workspaceId,
          qaCaseId: id,
        },
      },
      data: { expiresAt: new Date(Date.now() - EXPIRED_AGO_MS) },
    });
    const next = await acquire(c, id, c.f.teammate.cookie);
    expect(next.status).toBe(OK);
    const loaded = await readWorkbook(c, id);
    expect(loaded.lock?.userId).toBe(c.f.teammate.id);
  });

  it('이전 token으로는 저장할 수 없다', async () => {
    const id = await newCase(c);
    const workbook = await createWorkbook(c, id);
    const first = await grant(c, id);
    const second = await grant(c, id, c.f.member.cookie, { takeover: true });
    expect(second.lockToken).not.toBe(first.lockToken);

    const old = await patch(c, id, c.f.member.cookie, {
      lockToken: first.lockToken,
      baseVersion: 1,
      requestId: randomUUID(),
      operations: [cellOp(workbook, '이전 token')],
    });
    expect(old.status).toBe(CONFLICT);
    expect(await old.json()).toMatchObject({ code: 'qa.tc_lock_conflict' });

    const current = await patch(c, id, c.f.member.cookie, {
      lockToken: second.lockToken,
      baseVersion: 1,
      requestId: randomUUID(),
      operations: [cellOp(workbook, '새 token')],
    });
    expect(current.status).toBe(OK);
  });

  it('같은 사용자는 이어 쓰기를 할 수 있고 다른 사용자는 유효한 잠금을 뺏을 수 없다', async () => {
    const id = await newCase(c);
    await createWorkbook(c, id);
    await grant(c, id);

    const withoutTakeover = await acquire(c, id, c.f.member.cookie);
    expect(withoutTakeover.status).toBe(CONFLICT);

    const takeover = await acquire(c, id, c.f.member.cookie, {
      takeover: true,
    });
    expect(takeover.status).toBe(OK);

    const other = await acquire(c, id, c.f.teammate.cookie, {
      takeover: true,
    });
    expect(other.status).toBe(CONFLICT);
    expect(await other.json()).toMatchObject({ code: 'qa.tc_lock_conflict' });
  });

  it('heartbeat는 만료를 늘리고 해제하면 다른 사용자가 잠근다', async () => {
    const id = await newCase(c);
    await createWorkbook(c, id);
    const lock = await grant(c, id);
    const heartbeat = await callQa(
      c.f,
      workbookPath(id, '/lock/heartbeat'),
      c.f.member.cookie,
      { method: 'POST', body: { lockToken: lock.lockToken } },
    );
    expect(heartbeat.status).toBe(OK);
    const renewed = (await heartbeat.json()) as QaTcLockGrant;
    expect(new Date(renewed.expiresAt).getTime()).toBeGreaterThanOrEqual(
      new Date(lock.expiresAt).getTime(),
    );

    const released = await callQa(
      c.f,
      workbookPath(id, '/lock'),
      c.f.member.cookie,
      {
        method: 'DELETE',
        body: { lockToken: lock.lockToken },
      },
    );
    expect(released.status).toBe(NO_CONTENT);
    expect((await acquire(c, id, c.f.teammate.cookie)).status).toBe(OK);
  });
});
